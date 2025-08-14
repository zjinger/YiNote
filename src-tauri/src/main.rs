#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use anyhow::Result;
use serde::{Deserialize, Serialize};
use sqlx::sqlite::{SqliteConnectOptions, SqliteJournalMode};
use sqlx::{sqlite::SqlitePoolOptions, Row, SqlitePool};
use std::path::PathBuf;
use std::str::FromStr;
use tauri::{Manager, State};
use tokio::time::Duration;
#[derive(Clone)]
struct DbState {
    pool: SqlitePool,
    db_dir: PathBuf,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
struct Todo {
    id: i64,
    title: String,
    done: bool,
    created_at: String,
    updated_at: Option<String>,
}

fn app_db_dir(handle: &tauri::AppHandle) -> Result<PathBuf> {
    let dir = handle.path().app_data_dir()?;
    std::fs::create_dir_all(&dir)?;
    Ok(dir)
}

async fn init_pool(db_path: &PathBuf) -> Result<SqlitePool> {
    // 确保父目录存在
    if let Some(parent) = db_path.parent() {
        std::fs::create_dir_all(parent)?;
    }

    // 显式指定“若不存在则创建”
    let opts = SqliteConnectOptions::from_str(&db_path.to_string_lossy())?
        .create_if_missing(true)
        .journal_mode(SqliteJournalMode::Wal) // 可选，但推荐
        .foreign_keys(true);

    let pool = SqlitePoolOptions::new()
        .max_connections(6)
        .min_connections(1)
        .acquire_timeout(Duration::from_secs(5))
        .connect_with(opts)
        .await?;

    // 常用 PRAGMA（也可以放 0001_xxx.sql）
    sqlx::query("PRAGMA synchronous = NORMAL;")
        .execute(&pool)
        .await?;

    // 迁移（确保 migrations 目录存在且已按 0001_*.sql 命名）
    sqlx::migrate!("./migrations").run(&pool).await?;

    Ok(pool)
}
/* --------------------- Commands --------------------- */

#[tauri::command]
async fn add_todo(state: State<'_, DbState>, title: String) -> Result<i64, String> {
    let res = sqlx::query("INSERT INTO todos (title) VALUES (?)")
        .bind(title)
        .execute(&state.pool)
        .await
        .map_err(|e| e.to_string())?;
    Ok(res.last_insert_rowid())
}

#[tauri::command]
async fn list_todos(state: State<'_, DbState>, only_undone: bool) -> Result<Vec<Todo>, String> {
    let sql = if only_undone {
        "SELECT id, title, done, created_at, updated_at FROM todos WHERE done=0 ORDER BY id DESC"
    } else {
        "SELECT id, title, done, created_at, updated_at FROM todos ORDER BY id DESC"
    };

    let rows = sqlx::query(sql)
        .fetch_all(&state.pool)
        .await
        .map_err(|e| e.to_string())?;

    let list: Vec<Todo> = rows
        .into_iter()
        .map(|r| Todo {
            id: r.get::<i64, _>("id"),
            title: r.get::<String, _>("title"),
            done: {
                let v: i64 = r.get("done");
                v != 0
            },
            created_at: r.get::<String, _>("created_at"),
            updated_at: r.try_get::<String, _>("updated_at").ok(),
        })
        .collect();

    Ok(list)
}

#[tauri::command]
async fn set_done(state: State<'_, DbState>, id: i64, done: bool) -> Result<(), String> {
    sqlx::query("UPDATE todos SET done=?, updated_at=datetime('now') WHERE id=?")
        .bind(done as i64)
        .bind(id)
        .execute(&state.pool)
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
async fn delete_todo(state: State<'_, DbState>, id: i64) -> Result<(), String> {
    sqlx::query("DELETE FROM todos WHERE id=?")
        .bind(id)
        .execute(&state.pool)
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
async fn open_db_dir(state: State<'_, DbState>) -> Result<(), String> {
    // 指定 Option 的类型参数
    tauri_plugin_opener::open_path(state.db_dir.clone(), None::<&str>).map_err(|e| e.to_string())
}
#[tauri::command]
/* --------------------- main --------------------- */
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

fn main() -> Result<()> {
    tauri::Builder::default()
        .plugin(tauri_plugin_log::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let handle = app.handle().clone();
            let db_dir = app_db_dir(&handle)?;
            let db_path = db_dir.join("app.db");

            // 方便定位：打印最终数据库路径
            println!("[DB] Using path: {}", db_path.display());

            let pool = tauri::async_runtime::block_on(init_pool(&db_path))?;
            handle.manage(DbState { pool, db_dir });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            add_todo,
            list_todos,
            set_done,
            delete_todo,
            open_db_dir,
            greet
        ])
        .run(tauri::generate_context!())?;
    Ok(())
}
