export interface TranslationDict {
  [key: string]: string;
}

export interface TranslatorState {
  isFullDictLoaded: boolean;
  isLoading: boolean;
  error: string | null;
}

class TranslatorService {
  private basicDict: TranslationDict = {
    'user': '用户',
    'users': '用户',
    'student': '学生',
    'teacher': '老师',
    'course': '课程',
    'order': '订单',
    'product': '商品',
    'category': '分类',
    'post': '文章',
    'comment': '评论',
    'id': 'ID',
    'name': '名称',
    'email': '邮箱',
    'password': '密码',
    'username': '用户名',
    'created_at': '创建时间',
    'updated_at': '更新时间',
  };

  private fullDict: TranslationDict | null = null;
  private userDict: TranslationDict = {};
  private state: TranslatorState = {
    isFullDictLoaded: false,
    isLoading: false,
    error: null,
  };

  constructor() {
    this.loadUserDict();
  }

  getState(): TranslatorState {
    return this.state;
  }

  private loadUserDict() {
    try {
      const saved = localStorage.getItem('user_translation_dict');
      if (saved) {
        this.userDict = JSON.parse(saved);
      }
    } catch (error) {
      console.error('Failed to load user dictionary:', error);
    }
  }

  private saveUserDict() {
    try {
      localStorage.setItem('user_translation_dict', JSON.stringify(this.userDict));
    } catch (error) {
      console.error('Failed to save user dictionary:', error);
    }
  }

  async loadFullDictionary(): Promise<boolean> {
    if (this.state.isFullDictLoaded || this.state.isLoading) {
      return this.state.isFullDictLoaded;
    }

    this.state.isLoading = true;
    this.state.error = null;

    try {
      console.log('[DICT] Loading dictionary from /dict/database-en-zh.json');
      const response = await fetch('/dict/database-en-zh.json');
      console.log('[DICT] Response status:', response.status);
      if (!response.ok) {
        throw new Error('Failed to load dictionary');
      }
      this.fullDict = await response.json();
      console.log('[DICT] Dictionary loaded with', Object.keys(this.fullDict).length, 'entries');
      this.state.isFullDictLoaded = true;
      return true;
    } catch (error) {
      this.state.error = error instanceof Error ? error.message : 'Unknown error';
      console.error('[DICT] Failed to load full dictionary:', error);
      return false;
    } finally {
      this.state.isLoading = false;
    }
  }

  translate(word: string): string {
    if (!word) return word;
    
    const lowerWord = word.toLowerCase();
    
    if (lowerWord === word) {
      return this.userDict[word] 
        || this.fullDict?.[word] 
        || this.basicDict[word] 
        || word;
    }
    
    const translated = this.userDict[lowerWord] 
      || this.fullDict?.[lowerWord] 
      || this.basicDict[lowerWord];
    
    if (translated) {
      if (word[0] === word[0].toUpperCase()) {
        return translated.charAt(0).toUpperCase() + translated.slice(1);
      }
      return translated;
    }
    
    return word;
  }

  addUserTranslation(english: string, chinese: string): void {
    if (!english.trim()) return;
    
    const key = english.toLowerCase().trim();
    this.userDict[key] = chinese.trim();
    this.saveUserDict();
  }

  removeUserTranslation(english: string): void {
    const key = english.toLowerCase().trim();
    delete this.userDict[key];
    this.saveUserDict();
  }

  getUserTranslations(): TranslationDict {
    return { ...this.userDict };
  }

  clearUserDict(): void {
    this.userDict = {};
    this.saveUserDict();
  }

  getTranslationCount(): number {
    return (this.fullDict ? Object.keys(this.fullDict).length : 0) + 
           Object.keys(this.userDict).length;
  }
}

export const translator = new TranslatorService();
export default translator;
