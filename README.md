# SQL 转 ER 图工具

一个基于 Vue3 + TypeScript + AntV X6 的纯前端 SQL 转 ER 图工具，支持将 MySQL CREATE TABLE 语句转换为标准的 E-R 图（实体 - 关系图）。

## 功能特性

- ✅ 解析 MySQL CREATE TABLE 语句
- ✅ 自动识别表名、字段名、字段类型、主键、外键
- ✅ 生成标准 Chen 记法 E-R 图（实体为矩形，属性为圆角矩形，关系为菱形）
- ✅ 支持英文表名/字段名转中文（内置 2700+ 计算机专业术语词典）
- ✅ 支持自定义翻译术语
- ✅ 画布拖拽、缩放、平移
- ✅ 节点拖拽
- ✅ 支持截图保存 ER 图
- ✅ 纯前端运行，无需后端服务

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 启动开发服务器

```bash
npm run dev
```

访问 http://localhost:3010/ 即可使用。

### 3. 构建生产版本

```bash
npm run build
```

## 使用说明

### 基本使用

1. **输入 SQL**：在左侧文本框中粘贴 MySQL CREATE TABLE 语句
2. **生成 ER 图**：点击"生成 E-R 图"按钮
3. **查看结果**：右侧将显示可视化的 ER 图

### 中英文转换

1. **转换为中文**：点击"转换为中文"按钮，将英文表名和字段名翻译为中文
2. **加载词库**：首次使用会提示加载完整词库（2700+ 术语）
3. **自定义翻译**：点击"📚 翻译管理"添加自定义术语翻译

### 画布操作

- **拖拽画布**：鼠标左键拖拽空白区域
- **拖拽节点**：鼠标左键拖拽节点
- **缩放**：鼠标滚轮 或 点击 🔍+/🔍- 按钮
- **重置**：点击 ↺ 按钮
- **多选**：按住 Ctrl + 鼠标框选

### 保存 ER 图

**推荐使用系统截图工具**：
- Windows：`Win + Shift + S` 或使用截图工具
- macOS：`Cmd + Shift + 4`
- 或使用浏览器插件、QQ/微信截图等

调整到合适的缩放比例和视角后，直接截图即可保存清晰的 ER 图。

## 示例 SQL

### 英文示例

```sql
CREATE TABLE users (
  id INT NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  email VARCHAR(100) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
);

CREATE TABLE posts (
  id INT NOT NULL AUTO_INCREMENT,
  title VARCHAR(200) NOT NULL,
  content TEXT,
  author_id INT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  FOREIGN KEY (author_id) REFERENCES users(id)
);
```

### 中文示例

```sql
CREATE TABLE 用户 (
  用户 ID INT NOT NULL AUTO_INCREMENT,
  用户名 VARCHAR(50) NOT NULL,
  邮箱 VARCHAR(100) NOT NULL,
  创建时间 DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (用户 ID)
);

CREATE TABLE 文章 (
  文章 ID INT NOT NULL AUTO_INCREMENT,
  标题 VARCHAR(200) NOT NULL,
  内容 TEXT,
  作者 ID INT NOT NULL,
  创建时间 DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (文章 ID),
  FOREIGN KEY (作者 ID) REFERENCES 用户 (用户 ID)
);
```

## 支持的 SQL 语法

本工具支持 **VSCode 中 MySQL 查看 DDL 的默认格式**，即从数据库导出或复制的标准 CREATE TABLE 语句。

### 完整示例

```sql
CREATE TABLE `table_name` (
  `id` bigint NOT NULL AUTO_INCREMENT COMMENT 'ID',
  `name` varchar(50) NOT NULL COMMENT '名称',
  `status` tinyint DEFAULT '0' COMMENT '状态',
  `create_time` datetime DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `update_time` datetime DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  KEY `idx_name` (`name`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB AUTO_INCREMENT=1 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='表注释';
```

### 字段定义

```sql
`field_name` TYPE [NOT NULL] [DEFAULT value] [COMMENT 'comment'] [AUTO_INCREMENT]
```

**支持的类型**：
- 数值类型：`int`, `bigint`, `smallint`, `tinyint`, `decimal`, `double`, `float`
- 字符串类型：`varchar`, `char`, `text`, `tinytext`, `mediumtext`, `longtext`
- 时间类型：`datetime`, `timestamp`, `date`, `time`, `year`
- 其他类型：`bit`, `blob`, `json`, `enum`, `set`

**支持的修饰符**：
- `NOT NULL` - 非空约束
- `NULL` - 允许空值
- `DEFAULT value` - 默认值
- `AUTO_INCREMENT` - 自增
- `COMMENT 'text'` - 字段注释
- `ON UPDATE CURRENT_TIMESTAMP` - 更新时间戳

### 主键定义

```sql
-- 方式 1：单独定义
PRIMARY KEY (`field_name`)

-- 方式 2：字段级定义
`field_name` TYPE PRIMARY KEY

-- 复合主键
PRIMARY KEY (`field1`, `field2`)
```

### 外键定义

```sql
FOREIGN KEY (`field_name`) REFERENCES `table_name`(`field_name`)
```

### 索引定义

```sql
-- 普通索引
KEY `idx_name` (`name`)

-- 唯一索引
UNIQUE KEY `uk_email` (`email`)

-- 多列索引
KEY `idx_multi` (`col1`, `col2`)
```

### 表选项

```sql
ENGINE=InnoDB                    -- 存储引擎
AUTO_INCREMENT=1                 -- 自增起始值
DEFAULT CHARSET=utf8mb4          -- 字符集
COLLATE=utf8mb4_0900_ai_ci       -- 排序规则
COMMENT='表注释'                  -- 表注释
```

### 不支持的语法

- ❌ 存储过程、函数、触发器
- ❌ VIEW 创建语句
- ❌ 分区表语法
- ❌ 临时表（`CREATE TEMPORARY TABLE`）
- ❌ 其他数据库方言（Oracle、SQL Server 等）

## 技术栈

- **前端框架**：Vue 3 + TypeScript
- **构建工具**：Vite
- **图形库**：AntV X6
- **样式**：TailwindCSS

## 项目结构

```
SQL_TO_ER/
├── public/
│   └── dict/
│       └── database-en-zh.json    # 中英文翻译词典
├── src/
│   ├── utils/
│   │   ├── sqlParser.ts           # SQL 解析器
│   │   └── translator.ts          # 翻译服务
│   ├── App.vue                    # 主组件
│   ├── main.ts                    # 入口文件
│   └── style.css                  # 全局样式
├── package.json
├── vite.config.ts
├── tailwind.config.js
└── README.md
```

## 翻译词典

内置词典包含 2700+ 计算机专业术语，涵盖：

- 数据库术语（table, column, field, index, key 等）
- SQL 命令（select, insert, update, delete, join 等）
- 数据库系统（mysql, postgresql, mongodb, redis 等）
- 编程语言（javascript, typescript, python, java 等）
- 通用 IT 术语（server, client, network, protocol 等）
- 业务术语（order, product, customer, payment 等）
- 常见复合词（file_url, user_name, create_time 等）

### 添加新术语

1. 打开"📚 翻译管理"
2. 输入英文术语和中文翻译
3. 点击"添加"保存
4. 自定义翻译会保存到浏览器 LocalStorage

### 翻译说明

**翻译优先级**：自定义翻译 > 完整词典 > 基础词典 > 保持原文

**翻译限制**：
- 词典仅包含预定义的术语，未收录的词汇将保持原文
- 复合词（如 `file_url`）需要在词典中有完整匹配才能翻译
- 如果字段名未在词典中定义，将保持英文原文
- 可以通过"翻译管理"手动添加未收录的术语

**示例**：
- ✅ `user` → `用户`（基础词典）
- ✅ `file_url` → `文件链接`（完整词典）
- ✅ `custom_field` → `custom_field`（未收录，保持原文）
- ✅ 手动添加 `custom_field` → `自定义字段` 后即可翻译

## 注意事项

- 仅支持 MySQL 语法的 CREATE TABLE 语句
- 外键关系仅支持单字段外键
- **中文转换依赖词典匹配，未收录的术语将保持英文**
- 纯前端应用，刷新页面后自定义翻译会保留，但 SQL 输入会清空
- 截图保存时建议先调整到合适的缩放比例和视角，以获得最佳效果

## 开发说明

### 添加新词典条目

编辑 `public/dict/database-en-zh.json` 文件，添加新的术语翻译：

```json
{
  "new_term": "新术语",
  "another_term": "另一个术语"
}
```

### 修改翻译逻辑

编辑 `src/utils/translator.ts` 文件，修改翻译服务。

### 修改 SQL 解析逻辑

编辑 `src/utils/sqlParser.ts` 文件，修改 SQL 解析器。

## License

MIT
