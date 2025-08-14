PRAGMA foreign_keys = ON;            -- 开启外键约束
PRAGMA journal_mode = WAL;           -- 建议使用 WAL 日志模式提升并发
PRAGMA synchronous = NORMAL;         -- 性能与可靠性折中

/* =========================================================
   YiNote 记账库 Schema v1
   约定：
   1）主键 id 均为 TEXT(UUID) —— 在应用代码中生成并传入
   2）金额使用“分”为单位，存储为 INTEGER，避免浮点误差
   3）时间使用 ISO8601 字符串（例如：2025-08-08 12:34:56）
   4）触发器：自动维护 updatedAt（以及缺省 createdAt）
   5）账户余额联动建议在应用层处理（事务内）
   ========================================================= */

/* ==================== 账本 ==================== */
CREATE TABLE IF NOT EXISTS books (
  id        TEXT PRIMARY KEY,        -- UUID（代码生成）
  name      TEXT NOT NULL,           -- 账本名称
  currency  TEXT NOT NULL DEFAULT 'CNY', -- 币种
  color     TEXT,                    -- 颜色（可选）
  cover     TEXT,                    -- 封面图（可选：相对路径/URL）
  createdAt TEXT NOT NULL,           -- 创建时间（ISO8601）
  updatedAt TEXT NOT NULL            -- 更新时间（ISO8601）
);

CREATE TRIGGER IF NOT EXISTS trg_books_insert_ts
BEFORE INSERT ON books
FOR EACH ROW
BEGIN
  SELECT CASE WHEN NEW.createdAt IS NULL OR NEW.createdAt = ''
              THEN NEW.createdAt := datetime('now','localtime') END;
  SELECT CASE WHEN NEW.updatedAt IS NULL OR NEW.updatedAt = ''
              THEN NEW.updatedAt := datetime('now','localtime') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_books_update_ts
BEFORE UPDATE ON books
FOR EACH ROW
BEGIN
  SELECT NEW.updatedAt := datetime('now','localtime');
END;

/* ==================== 账户 ==================== */
CREATE TABLE IF NOT EXISTS accounts (
  id        TEXT PRIMARY KEY,        -- UUID（代码生成）
  bookId    TEXT NOT NULL,           -- 所属账本
  name      TEXT NOT NULL,           -- 账户名称
  type      TEXT NOT NULL CHECK (type IN ('cash','bank','credit','ewallet','other')), -- 账户类型
  balance   INTEGER NOT NULL DEFAULT 0,  -- 当前余额（分）
  note      TEXT,                    -- 备注
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  FOREIGN KEY (bookId) REFERENCES books(id) ON DELETE CASCADE,
  UNIQUE(bookId, name)               -- 同一账本内账户名唯一
);
CREATE INDEX IF NOT EXISTS idx_accounts_book ON accounts(bookId);

CREATE TRIGGER IF NOT EXISTS trg_accounts_insert_ts
BEFORE INSERT ON accounts
FOR EACH ROW
BEGIN
  SELECT CASE WHEN NEW.createdAt IS NULL OR NEW.createdAt = ''
              THEN NEW.createdAt := datetime('now','localtime') END;
  SELECT CASE WHEN NEW.updatedAt IS NULL OR NEW.updatedAt = ''
              THEN NEW.updatedAt := datetime('now','localtime') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_accounts_update_ts
BEFORE UPDATE ON accounts
FOR EACH ROW
BEGIN
  SELECT NEW.updatedAt := datetime('now','localtime');
END;

/* ==================== 分类 ==================== */
CREATE TABLE IF NOT EXISTS categories (
  id        TEXT PRIMARY KEY,        -- UUID（代码生成）
  bookId    TEXT NOT NULL,           -- 所属账本
  name      TEXT NOT NULL,           -- 分类名
  type      TEXT NOT NULL CHECK (type IN ('expense','income','transfer')), -- 类型：支出/收入/转账
  parentId  TEXT,                    -- 父级分类（可空）
  icon      TEXT,                    -- 图标（可选）
  color     TEXT,                    -- 颜色（可选）
  sort      INTEGER DEFAULT 0,       -- 排序
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  FOREIGN KEY (bookId)  REFERENCES books(id)       ON DELETE CASCADE,
  FOREIGN KEY (parentId) REFERENCES categories(id) ON DELETE SET NULL,
  UNIQUE(bookId, name, type)         -- 同账本+类型下分类名唯一
);
CREATE INDEX IF NOT EXISTS idx_categories_book  ON categories(bookId);
CREATE INDEX IF NOT EXISTS idx_categories_parent ON categories(parentId);

CREATE TRIGGER IF NOT EXISTS trg_categories_insert_ts
BEFORE INSERT ON categories
FOR EACH ROW
BEGIN
  SELECT CASE WHEN NEW.createdAt IS NULL OR NEW.createdAt = ''
              THEN NEW.createdAt := datetime('now','localtime') END;
  SELECT CASE WHEN NEW.updatedAt IS NULL OR NEW.updatedAt = ''
              THEN NEW.updatedAt := datetime('now','localtime') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_categories_update_ts
BEFORE UPDATE ON categories
FOR EACH ROW
BEGIN
  SELECT NEW.updatedAt := datetime('now','localtime');
END;

/* ==================== 交易 ==================== */
CREATE TABLE IF NOT EXISTS transactions (
  id          TEXT PRIMARY KEY,      -- UUID（代码生成）
  bookId      TEXT NOT NULL,         -- 所属账本
  type        TEXT NOT NULL CHECK (type IN ('expense','income','transfer')), -- 交易类型
  categoryId  TEXT,                  -- 分类（转账可空）
  accountId   TEXT,                  -- 主账户（支出/收入/转账）
  toAccountId TEXT,                  -- 转入账户（仅转账）
  amount      INTEGER NOT NULL,      -- 金额（分，转账用绝对值）
  fee         INTEGER NOT NULL DEFAULT 0, -- 手续费（分）
  merchant    TEXT,                  -- 商户/对象（可选）
  note        TEXT,                  -- 备注（可选）
  happenedAt  TEXT NOT NULL,         -- 发生时间（ISO8601）
  createdAt   TEXT NOT NULL,
  updatedAt   TEXT NOT NULL,
  FOREIGN KEY (bookId)      REFERENCES books(id)      ON DELETE CASCADE,
  FOREIGN KEY (categoryId)  REFERENCES categories(id) ON DELETE SET NULL,
  FOREIGN KEY (accountId)   REFERENCES accounts(id)   ON DELETE SET NULL,
  FOREIGN KEY (toAccountId) REFERENCES accounts(id)   ON DELETE SET NULL,
  CHECK (type <> 'transfer' OR toAccountId IS NOT NULL) -- 转账必须有 toAccountId
);
CREATE INDEX IF NOT EXISTS idx_tx_book_time ON transactions(bookId, happenedAt);
CREATE INDEX IF NOT EXISTS idx_tx_category   ON transactions(categoryId);
CREATE INDEX IF NOT EXISTS idx_tx_account    ON transactions(accountId);
CREATE INDEX IF NOT EXISTS idx_tx_toAccount  ON transactions(toAccountId);

CREATE TRIGGER IF NOT EXISTS trg_transactions_insert_ts
BEFORE INSERT ON transactions
FOR EACH ROW
BEGIN
  SELECT CASE WHEN NEW.createdAt IS NULL OR NEW.createdAt = ''
              THEN NEW.createdAt := datetime('now','localtime') END;
  SELECT CASE WHEN NEW.updatedAt IS NULL OR NEW.updatedAt = ''
              THEN NEW.updatedAt := datetime('now','localtime') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_transactions_update_ts
BEFORE UPDATE ON transactions
FOR EACH ROW
BEGIN
  SELECT NEW.updatedAt := datetime('now','localtime');
END;

/* ==================== 附件 ==================== */
CREATE TABLE IF NOT EXISTS attachments (
  id            TEXT PRIMARY KEY,    -- UUID（代码生成）
  transactionId TEXT NOT NULL,       -- 关联交易
  filePath      TEXT NOT NULL,       -- 文件路径（相对/绝对）
  mimeType      TEXT,                -- MIME 类型
  size          INTEGER,             -- 文件大小（字节）
  createdAt     TEXT NOT NULL,
  updatedAt     TEXT NOT NULL,
  FOREIGN KEY (transactionId) REFERENCES transactions(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_attachments_tx ON attachments(transactionId);

CREATE TRIGGER IF NOT EXISTS trg_attachments_insert_ts
BEFORE INSERT ON attachments
FOR EACH ROW
BEGIN
  SELECT CASE WHEN NEW.createdAt IS NULL OR NEW.createdAt = ''
              THEN NEW.createdAt := datetime('now','localtime') END;
  SELECT CASE WHEN NEW.updatedAt IS NULL OR NEW.updatedAt = ''
              THEN NEW.updatedAt := datetime('now','localtime') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_attachments_update_ts
BEFORE UPDATE ON attachments
FOR EACH ROW
BEGIN
  SELECT NEW.updatedAt := datetime('now','localtime');
END;

/* ==================== 预算 ==================== */
CREATE TABLE IF NOT EXISTS budgets (
  id         TEXT PRIMARY KEY,       -- UUID（代码生成）
  bookId     TEXT NOT NULL,          -- 所属账本
  month      TEXT NOT NULL,          -- 预算月份（YYYY-MM）
  categoryId TEXT NOT NULL,          -- 预算对应分类
  amount     INTEGER NOT NULL,       -- 预算金额（分）
  createdAt  TEXT NOT NULL,
  updatedAt  TEXT NOT NULL,
  FOREIGN KEY (bookId)     REFERENCES books(id)      ON DELETE CASCADE,
  FOREIGN KEY (categoryId) REFERENCES categories(id) ON DELETE CASCADE,
  UNIQUE(bookId, month, categoryId) -- 同账本+月份+分类唯一
);
CREATE INDEX IF NOT EXISTS idx_budgets_book_month ON budgets(bookId, month);

CREATE TRIGGER IF NOT EXISTS trg_budgets_insert_ts
BEFORE INSERT ON budgets
FOR EACH ROW
BEGIN
  SELECT CASE WHEN NEW.createdAt IS NULL OR NEW.createdAt = ''
              THEN NEW.createdAt := datetime('now','localtime') END;
  SELECT CASE WHEN NEW.updatedAt IS NULL OR NEW.updatedAt = ''
              THEN NEW.updatedAt := datetime('now','localtime') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_budgets_update_ts
BEFORE UPDATE ON budgets
FOR EACH ROW
BEGIN
  SELECT NEW.updatedAt := datetime('now','localtime');
END;

/* ==================== 统计视图（图表用） ==================== */
CREATE VIEW IF NOT EXISTS v_monthly_summary AS
SELECT
  bookId,
  substr(happenedAt, 1, 7) AS month,            -- 提取 YYYY-MM
  SUM(CASE WHEN type='expense' THEN amount ELSE 0 END) AS total_expense,
  SUM(CASE WHEN type='income'  THEN amount ELSE 0 END) AS total_income
FROM transactions
GROUP BY bookId, month;
