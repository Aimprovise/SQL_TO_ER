export interface Column {
  name: string;
  type: string;
  isPrimaryKey: boolean;
  isNullable: boolean;
}

export interface Table {
  name: string;
  columns: Column[];
}

export interface ForeignKey {
  sourceTable: string;
  sourceColumn: string;
  targetTable: string;
  targetColumn: string;
}

export interface ParseResult {
  tables: Table[];
  foreignKeys: ForeignKey[];
}

import { translator } from './translator';

export function translateSQL(sql: string): string {
  let translatedSQL = sql;
  
  const createTableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"]?([\u4e00-\u9fa5\w]+)[`"]?\s*\(([\s\S]*?)\)\s*(?:ENGINE[\s\S]*?)?(?:;|$)/gi;
  let match;
  
  const matches: Array<{
    fullMatch: string;
    tableName: string;
    tableContent: string;
    index: number;
  }> = [];
  
  while ((match = createTableRegex.exec(sql)) !== null) {
    matches.push({
      fullMatch: match[0],
      tableName: match[1],
      tableContent: match[2],
      index: match.index,
    });
  }
  
  for (const m of matches) {
    const translatedTableName = translator.translate(m.tableName);
    
    console.log('[TRANSLATE] Table name:', m.tableName, '->', translatedTableName);
    console.log('[TRANSLATE] Full dict loaded:', translator.getState().isFullDictLoaded);
    
    let translatedContent = m.tableContent;
    
    const columnRegex = /^\s*[`"]?([\u4e00-\u9fa5\w]+)[`"]?\s+[\w()]+/gm;
    let columnMatch;
    const columnsToTranslate: Array<{ original: string; translated: string }> = [];
    
    while ((columnMatch = columnRegex.exec(m.tableContent)) !== null) {
      const originalName = columnMatch[1];
      if (!columnsToTranslate.some(c => c.original === originalName)) {
        const translated = translator.translate(originalName);
        console.log('[TRANSLATE] Column:', originalName, '->', translated);
        columnsToTranslate.push({
          original: originalName,
          translated: translated,
        });
      }
    }
    
    columnsToTranslate.forEach(({ original, translated }) => {
      if (original !== translated) {
        console.log('[TRANSLATE] Replacing column:', original, '->', translated);
        // 匹配字段名（可能有反引号）+ 类型，保留前面的空格
        const escapedOriginal = original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp('([`"\']?)' + escapedOriginal + '([`"\']?)\\s+([\\w()]+)', 'g');
        translatedContent = translatedContent.replace(regex, '$1' + translated + '$2 $3');
      }
    });
    
    console.log('[TRANSLATE] Original table name:', m.tableName);
    console.log('[TRANSLATE] Translated table name:', translatedTableName);
    console.log('[TRANSLATE] Content changed:', m.tableContent !== translatedContent);
    
    // 直接在 tableContent 中替换表名
    const tableNameEscaped = m.tableName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const tableRegex = new RegExp('CREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?[`"\']?' + tableNameEscaped + '[`"\']?', 'gi');
    translatedContent = translatedContent.replace(tableRegex, (match) => {
      return match.replace(m.tableName, translatedTableName);
    });
    
    // 构建完整的 CREATE TABLE 语句进行替换
    const originalStart = sql.substring(m.index, m.index + m.fullMatch.length);
    const translatedStart = originalStart
      .replace(m.tableName, translatedTableName)
      .replace(m.tableContent, translatedContent);
    
    translatedSQL = translatedSQL.substring(0, m.index) + translatedStart + translatedSQL.substring(m.index + m.fullMatch.length);
  }
  
  return translatedSQL;
}

export function parseSQL(sql: string): ParseResult {
  const tables: Table[] = [];
  const foreignKeys: ForeignKey[] = [];
  
  const createTableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"]?([\u4e00-\u9fa5\w]+)[`"]?\s*\(([\s\S]*?)\)\s*(?:ENGINE[\s\S]*?)?(?:;|$)/gi;
  let match;
  
  while ((match = createTableRegex.exec(sql)) !== null) {
    const tableName = match[1];
    const tableContent = match[2];
    const table: Table = {
      name: tableName,
      columns: []
    };
    
    const primaryKeys = extractPrimaryKeys(tableContent);
    const columns = extractColumns(tableContent, primaryKeys);
    table.columns = columns;
    
    tables.push(table);
    
    const fks = extractForeignKeys(tableName, tableContent);
    foreignKeys.push(...fks);
  }
  
  return { tables, foreignKeys };
}

function extractPrimaryKeys(content: string): string[] {
  const keys: string[] = [];
  let match;
  
  const primaryKeyRegex = /PRIMARY\s+KEY\s*(?:USING\s+\w+)?\s*\(\s*([^)]+)\s*\)/gi;
  while ((match = primaryKeyRegex.exec(content)) !== null) {
    const keyColumns = match[1].split(',').map(k => k.trim().replace(/[`"]/g, ''));
    keys.push(...keyColumns);
  }
  
  const columnPrimaryKeyRegex = /[`"]?([\u4e00-\u9fa5\w]+)[`"]?\s+[\w()]+[^,]*?\bPRIMARY\s+KEY\b/gi;
  while ((match = columnPrimaryKeyRegex.exec(content)) !== null) {
    const name = match[1].replace(/[`"]/g, '');
    if (!keys.includes(name)) {
      keys.push(name);
    }
  }
  
  return keys;
}

function extractColumns(content: string, primaryKeys: string[]): Column[] {
  const columns: Column[] = [];
  const lines = content.split(',');
  
  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine || 
        trimmedLine.toUpperCase().startsWith('PRIMARY KEY') || 
        trimmedLine.toUpperCase().startsWith('FOREIGN KEY') ||
        trimmedLine.toUpperCase().startsWith('CONSTRAINT') ||
        (trimmedLine.toUpperCase().startsWith('KEY ') && !trimmedLine.includes('varchar') && !trimmedLine.includes('int') && !trimmedLine.includes('bigint')) ||
        (trimmedLine.toUpperCase().startsWith('KEY`') && !trimmedLine.includes('varchar') && !trimmedLine.includes('int') && !trimmedLine.includes('bigint')) ||
        (trimmedLine.toUpperCase().startsWith('UNIQUE KEY') && !trimmedLine.includes('varchar') && !trimmedLine.includes('int') && !trimmedLine.includes('bigint')) ||
        trimmedLine.toUpperCase().startsWith('CHARSET') ||
        trimmedLine.toUpperCase().startsWith('COLLATE') ||
        trimmedLine.toUpperCase().startsWith('ENGINE') ||
        trimmedLine.toUpperCase().startsWith('DEFAULT CHARSET') ||
        trimmedLine.toUpperCase().startsWith('AUTO_INCREMENT')) {
      continue;
    }
    
    const columnMatch = trimmedLine.match(/^[`"]?([\u4e00-\u9fa5\w]+)[`"]?\s+([\w()]+)/);
    if (columnMatch) {
      const name = columnMatch[1].replace(/[`"]/g, '');
      const type = columnMatch[2];
      const isNullable = !trimmedLine.toUpperCase().includes('NOT NULL');
      const isPrimaryKey = primaryKeys.includes(name);
      
      columns.push({
        name,
        type,
        isPrimaryKey,
        isNullable
      });
    }
  }
  
  return columns;
}

function extractForeignKeys(sourceTable: string, content: string): ForeignKey[] {
  const foreignKeys: ForeignKey[] = [];
  const fkRegex = /FOREIGN\s+KEY\s*\(\s*[`"]?([\u4e00-\u9fa5\w]+)[`"]?\s*\)\s*REFERENCES\s*[`"]?([\u4e00-\u9fa5\w]+)[`"]?\s*\(\s*[`"]?([\u4e00-\u9fa5\w]+)[`"]?\s*\)/gi;
  let match;
  
  while ((match = fkRegex.exec(content)) !== null) {
    foreignKeys.push({
      sourceTable,
      sourceColumn: match[1],
      targetTable: match[2],
      targetColumn: match[3]
    });
  }
  
  return foreignKeys;
}

export const sampleSQL = `CREATE TABLE users (
  id INT NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  email VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
);

CREATE TABLE posts (
  id INT NOT NULL AUTO_INCREMENT,
  title VARCHAR(200) NOT NULL,
  content TEXT,
  author_id INT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  FOREIGN KEY (author_id) REFERENCES users(id)
);

CREATE TABLE comments (
  id INT NOT NULL AUTO_INCREMENT,
  post_id INT NOT NULL,
  user_id INT NOT NULL,
  content TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  FOREIGN KEY (post_id) REFERENCES posts(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE categories (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  PRIMARY KEY (id)
);

CREATE TABLE post_categories (
  post_id INT NOT NULL,
  category_id INT NOT NULL,
  PRIMARY KEY (post_id, category_id),
  FOREIGN KEY (post_id) REFERENCES posts(id),
  FOREIGN KEY (category_id) REFERENCES categories(id)
);`;

export const chineseSampleSQL = `CREATE TABLE 用户 (
  用户 ID INT NOT NULL AUTO_INCREMENT,
  用户名 VARCHAR(50) NOT NULL,
  邮箱 VARCHAR(100) NOT NULL,
  密码哈希 VARCHAR(255) NOT NULL,
  创建时间 DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (用户 ID)
);

CREATE TABLE 文章 (
  文章 ID INT NOT NULL AUTO_INCREMENT,
  标题 VARCHAR(200) NOT NULL,
  内容 TEXT,
  作者 ID INT NOT NULL,
  创建时间 DATETIME DEFAULT CURRENT_TIMESTAMP,
  更新时间 DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (文章 ID),
  FOREIGN KEY (作者 ID) REFERENCES 用户 (用户 ID)
);

CREATE TABLE 评论 (
  评论 ID INT NOT NULL AUTO_INCREMENT,
  文章 ID INT NOT NULL,
  用户 ID INT NOT NULL,
  评论内容 TEXT NOT NULL,
  创建时间 DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (评论 ID),
  FOREIGN KEY (文章 ID) REFERENCES 文章 (文章 ID),
  FOREIGN KEY (用户 ID) REFERENCES 用户 (用户 ID)
);

CREATE TABLE 分类 (
  分类 ID INT NOT NULL AUTO_INCREMENT,
  分类名称 VARCHAR(100) NOT NULL,
  分类描述 TEXT,
  PRIMARY KEY (分类 ID)
);

CREATE TABLE 文章分类 (
  文章 ID INT NOT NULL,
  分类 ID INT NOT NULL,
  PRIMARY KEY (文章 ID, 分类 ID),
  FOREIGN KEY (文章 ID) REFERENCES 文章 (文章 ID),
  FOREIGN KEY (分类 ID) REFERENCES 分类 (分类 ID)
);`;
