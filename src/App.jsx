import React, { useState, useEffect, useCallback } from "react";
import { Search, Plus, X, Pencil, Trash2, Film, ChefHat, ArrowUpDown } from "lucide-react";

const STORAGE_KEY = "recipes-list";

const SORT_OPTIONS = [
  { value: "newest", label: "追加が新しい順" },
  { value: "name-asc", label: "料理名（あいうえお順）" },
  { value: "ing-desc", label: "材料が多い順" },
  { value: "ing-asc", label: "材料が少ない順" },
  { value: "ing-name", label: "材料名順（1つ目の材料）" },
];

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// カタカナをひらがなに変換して比較しやすくする（検索の表記ゆれ対策）
function normalizeKana(str) {
  return str
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

const emptyRow = () => ({ id: uid(), name: "", amount: "" });

// 分量として認識するパターン（末尾から分量らしき部分を切り出す）
const QTY_PATTERN =
  "(?:少々|適量|ひとつまみ|お好みで|大さじ\\s?[0-9０-９.]+(?:/[0-9０-９]+)?|小さじ\\s?[0-9０-９.]+(?:/[0-9０-９]+)?|" +
  "[0-9０-９]+(?:\\.[0-9]+)?\\s?(?:g|ｇ|kg|ｋｇ|mg|ml|ｍｌ|cc|CC|L|ｌ|個|本|枚|玉|片|株|束|袋|缶|パック|カップ|杯|尾|切れ|房|かけ|滴|人分|cm|㎝)?)";
const QTY_REGEX = new RegExp("^(.*?)[\\s　]*(" + QTY_PATTERN + ")$");

function parseBulkText(text) {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((rawLine) => {
      let line = rawLine.replace(/^[-・*●○◆■□▪]\s*/, "");
      line = line.replace(/[・.]{2,}|…+/g, " ").trim();

      const colonMatch = line.match(/^(.+?)\s*[:：]\s*(.+)$/);
      if (colonMatch) {
        return { id: uid(), name: colonMatch[1].trim(), amount: colonMatch[2].trim() };
      }
      const m = line.match(QTY_REGEX);
      if (m && m[1].trim() && m[2].trim()) {
        return { id: uid(), name: m[1].trim(), amount: m[2].trim() };
      }
      return { id: uid(), name: line, amount: "" };
    });
}

const emptyForm = () => ({
  id: null,
  name: "",
  ingredients: [emptyRow()],
  seasonings: [emptyRow()],
  videoUrl: "",
});

function RowEditor({ label, rows, onChange, placeholderName, placeholderAmount, bulkPlaceholder }) {
  const [mode, setMode] = useState("list");
  const [bulkText, setBulkText] = useState("");

  const update = (id, field, value) => {
    onChange(rows.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };
  const remove = (id) => onChange(rows.filter((r) => r.id !== id));
  const add = () => onChange([...rows, emptyRow()]);

  const applyBulk = () => {
    const parsed = parseBulkText(bulkText);
    if (parsed.length === 0) return;
    const cleanedExisting = rows.filter((r) => r.name.trim() || r.amount.trim());
    onChange([...cleanedExisting, ...parsed]);
    setBulkText("");
    setMode("list");
  };

  return (
    <div style={{ marginBottom: 18 }}>
      <div className="rb-field-label-row">
        <div className="rb-field-label">{label}</div>
        <div className="rb-mode-toggle">
          <button
            type="button"
            className={mode === "list" ? "rb-mode-btn rb-mode-btn-active" : "rb-mode-btn"}
            onClick={() => setMode("list")}
          >
            1つずつ
          </button>
          <button
            type="button"
            className={mode === "bulk" ? "rb-mode-btn rb-mode-btn-active" : "rb-mode-btn"}
            onClick={() => setMode("bulk")}
          >
            まとめて貼り付け
          </button>
        </div>
      </div>

      {mode === "bulk" ? (
        <div>
          <textarea
            className="rb-textarea"
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={bulkPlaceholder}
            rows={5}
          />
          <div className="rb-bulk-hint">1行に1つずつ入力してください。分量も一緒に書けば自動で振り分けます。</div>
          <button type="button" className="rb-add-row" onClick={applyBulk} disabled={!bulkText.trim()}>
            <Plus size={14} /> リストに反映する
          </button>
        </div>
      ) : (
        <>
      {rows.map((row, i) => (
        <div key={row.id} style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "center" }}>
          <input
            className="rb-input"
            style={{ flex: 2 }}
            value={row.name}
            placeholder={placeholderName}
            onChange={(e) => update(row.id, "name", e.target.value)}
          />
          <input
            className="rb-input"
            style={{ flex: 1 }}
            value={row.amount}
            placeholder={placeholderAmount}
            onChange={(e) => update(row.id, "amount", e.target.value)}
          />
          <button
            type="button"
            onClick={() => remove(row.id)}
            className="rb-icon-btn"
            aria-label="この行を削除"
            disabled={rows.length === 1}
            style={{ opacity: rows.length === 1 ? 0.3 : 1 }}
          >
            <X size={16} />
          </button>
        </div>
      ))}
      <button type="button" onClick={add} className="rb-add-row">
        <Plus size={14} /> 行を追加
      </button>
        </>
      )}
    </div>
  );
}

function RecipeForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState(initial);

  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const clean = (rows) => rows.map((r) => ({ ...r, name: r.name.trim(), amount: r.amount.trim() })).filter((r) => r.name);
    onSave({
      ...form,
      name: form.name.trim(),
      ingredients: clean(form.ingredients),
      seasonings: clean(form.seasonings),
      videoUrl: form.videoUrl.trim(),
    });
  };

  return (
    <div className="rb-overlay" onClick={onCancel}>
      <form className="rb-modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="rb-modal-header">
          <span>{initial.id ? "レシピを編集" : "レシピを追加"}</span>
          <button type="button" className="rb-icon-btn" onClick={onCancel} aria-label="閉じる">
            <X size={18} />
          </button>
        </div>

        <div className="rb-field-label">料理名</div>
        <input
          className="rb-input rb-input-title"
          value={form.name}
          placeholder="例：肉じゃが"
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          autoFocus
        />

        <RowEditor
          label="材料"
          rows={form.ingredients}
          onChange={(ingredients) => setForm({ ...form, ingredients })}
          placeholderName="材料名（例：じゃがいも）"
          placeholderAmount="分量（例：3個）"
          bulkPlaceholder={"じゃがいも 3個\nにんじん 1本\n玉ねぎ 1個\n豚バラ肉 200g"}
        />

        <RowEditor
          label="調味料"
          rows={form.seasonings}
          onChange={(seasonings) => setForm({ ...form, seasonings })}
          placeholderName="調味料名（例：醤油）"
          placeholderAmount="分量（例：大さじ2）"
          bulkPlaceholder={"醤油 大さじ2\nみりん 大さじ1\n砂糖 小さじ1\n塩 少々"}
        />

        <div className="rb-field-label">参考動画URL（任意）</div>
        <input
          className="rb-input"
          style={{ marginBottom: 22 }}
          value={form.videoUrl}
          placeholder="https://..."
          onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
        />

        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
          <button type="button" className="rb-btn-ghost" onClick={onCancel}>
            キャンセル
          </button>
          <button type="submit" className="rb-btn-primary">
            保存する
          </button>
        </div>
      </form>
    </div>
  );
}

function RecipeListItem({ recipe, onOpen }) {
  const tabChar = recipe.name.trim().charAt(0) || "?";

  return (
    <button type="button" className="rb-card rb-card-mini" onClick={() => onOpen(recipe)}>
      <div className="rb-card-tab">{tabChar}</div>
      <h3 className="rb-card-title rb-card-title-mini">{recipe.name}</h3>
    </button>
  );
}

function RecipeDetail({ recipe, onClose, onEdit, onDelete }) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  return (
    <div className="rb-overlay" onClick={onClose}>
      <div className="rb-modal" onClick={(e) => e.stopPropagation()}>
        <div className="rb-modal-header">
          <span>{recipe.name}</span>
          <button type="button" className="rb-icon-btn" onClick={onClose} aria-label="閉じる">
            <X size={18} />
          </button>
        </div>

        {recipe.ingredients.length > 0 && (
          <div className="rb-list-block">
            <div className="rb-list-label">材料</div>
            <ul className="rb-list">
              {recipe.ingredients.map((r) => (
                <li key={r.id}>
                  <span>{r.name}</span>
                  <span className="rb-amount">{r.amount}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {recipe.seasonings.length > 0 && (
          <div className="rb-list-block">
            <div className="rb-list-label">調味料</div>
            <ul className="rb-list">
              {recipe.seasonings.map((r) => (
                <li key={r.id}>
                  <span>{r.name}</span>
                  <span className="rb-amount">{r.amount}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {recipe.videoUrl && (
          <a href={recipe.videoUrl} target="_blank" rel="noopener noreferrer" className="rb-video-link">
            <Film size={14} /> 参考動画を見る
          </a>
        )}

        <div className="rb-card-footer">
          {confirmingDelete ? (
            <div className="rb-confirm-row">
              <span>削除しますか？</span>
              <button className="rb-btn-danger" onClick={() => onDelete(recipe.id)}>
                削除する
              </button>
              <button className="rb-btn-ghost" onClick={() => setConfirmingDelete(false)}>
                やめる
              </button>
            </div>
          ) : (
            <>
              <button className="rb-icon-btn" onClick={() => onEdit(recipe)} aria-label="編集">
                <Pencil size={15} />
              </button>
              <button className="rb-icon-btn" onClick={() => setConfirmingDelete(true)} aria-label="削除">
                <Trash2 size={15} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RecipeBoxApp() {
  const [recipes, setRecipes] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [searchMode, setSearchMode] = useState("name"); // "name" | "ingredient"
  const [sortMode, setSortMode] = useState("newest");
  const [showForm, setShowForm] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState(null);
  const [selectedRecipeId, setSelectedRecipeId] = useState(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      setRecipes(raw ? JSON.parse(raw) : []);
    } catch {
      setRecipes([]);
    } finally {
      setLoaded(true);
    }
  }, []);

  const persist = useCallback((list) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      console.error("保存に失敗しました", e);
    }
  }, []);

  const updateRecipes = (list) => {
    setRecipes(list);
    persist(list);
  };

  const handleSave = (data) => {
    if (data.id) {
      updateRecipes(recipes.map((r) => (r.id === data.id ? data : r)));
    } else {
      updateRecipes([{ ...data, id: uid(), createdAt: Date.now() }, ...recipes]);
    }
    setShowForm(false);
    setEditingRecipe(null);
  };

  const handleDelete = (id) => {
    updateRecipes(recipes.filter((r) => r.id !== id));
    setSelectedRecipeId(null);
  };

  const filtered = recipes.filter((r) => {
    if (!query.trim()) return true;
    const q = normalizeKana(query);
    if (searchMode === "ingredient") {
      return r.ingredients.some((ing) => normalizeKana(ing.name).includes(q));
    }
    return normalizeKana(r.name).includes(q);
  });

  const sorted = [...filtered].sort((a, b) => {
    switch (sortMode) {
      case "name-asc":
        return a.name.localeCompare(b.name, "ja");
      case "ing-desc":
        return b.ingredients.length + b.seasonings.length - (a.ingredients.length + a.seasonings.length);
      case "ing-asc":
        return a.ingredients.length + a.seasonings.length - (b.ingredients.length + b.seasonings.length);
      case "ing-name": {
        const an = a.ingredients[0]?.name || "";
        const bn = b.ingredients[0]?.name || "";
        return an.localeCompare(bn, "ja");
      }
      default:
        return (b.createdAt || 0) - (a.createdAt || 0);
    }
  });

  return (
    <div className="rb-root">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;700&family=Zen+Kaku+Gothic+New:wght@400;500;700&display=swap');

        .rb-root {
          --paper: #FAF6EC;
          --ink: #2B2118;
          --card: #FFFDF9;
          --green: #3F6B4F;
          --green-dark: #2E5039;
          --stamp: #B23A3A;
          --line: #D8CDB8;
          --muted: #8A7F6A;
          min-height: 100vh;
          background: var(--paper);
          background-image:
            radial-gradient(circle at 1px 1px, rgba(43,33,24,0.05) 1px, transparent 0);
          background-size: 18px 18px;
          font-family: 'Zen Kaku Gothic New', sans-serif;
          color: var(--ink);
          padding-bottom: 90px;
        }
        .rb-header {
          position: sticky;
          top: 0;
          z-index: 10;
          background: var(--paper);
          border-bottom: 2px dashed var(--line);
          padding: 20px 16px 14px;
        }
        .rb-title {
          font-family: 'Shippori Mincho', serif;
          font-weight: 700;
          font-size: 26px;
          display: flex;
          align-items: center;
          gap: 10px;
          margin: 0 0 14px;
        }
        .rb-title-stamp {
          width: 34px; height: 34px;
          border-radius: 50%;
          border: 2px solid var(--stamp);
          color: var(--stamp);
          display: flex; align-items: center; justify-content: center;
          font-size: 15px; font-weight: 700;
          transform: rotate(-8deg);
          flex-shrink: 0;
        }
        .rb-controls { display: flex; flex-direction: column; gap: 10px; }
        .rb-search-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }
        .rb-search-wrap svg { position: absolute; left: 12px; color: var(--muted); }
        .rb-search {
          width: 100%;
          padding: 10px 12px 10px 36px;
          border-radius: 10px;
          border: 1.5px solid var(--line);
          background: var(--card);
          font-size: 15px;
          color: var(--ink);
          box-sizing: border-box;
        }
        .rb-search:focus, .rb-input:focus, .rb-select:focus { outline: 2px solid var(--green); outline-offset: 1px; }
        .rb-sort-wrap {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .rb-select {
          flex: 1;
          padding: 9px 10px;
          border-radius: 10px;
          border: 1.5px solid var(--line);
          background: var(--card);
          font-size: 14px;
          color: var(--ink);
          font-family: inherit;
        }
        .rb-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
          gap: 20px;
          padding: 20px 16px;
        }
        .rb-card {
          position: relative;
          background: var(--card);
          border-radius: 4px 12px 12px 12px;
          box-shadow: 0 3px 0 var(--line), 0 6px 16px rgba(43,33,24,0.10);
          padding: 22px 18px 16px 26px;
          margin-top: 14px;
        }
        .rb-card-mini {
          border: none;
          cursor: pointer;
          text-align: left;
          width: 100%;
          font-family: inherit;
          display: flex;
          align-items: center;
          min-height: 30px;
        }
        .rb-card-mini:hover {
          box-shadow: 0 3px 0 var(--line), 0 8px 20px rgba(43,33,24,0.16);
          transform: translateY(-1px);
        }
        .rb-card-mini:active { transform: translateY(0); }
        .rb-card-title-mini { margin: 0; font-size: 18px; }
        .rb-search-mode-toggle { width: 100%; }
        .rb-search-mode-toggle .rb-mode-btn {
          flex: 1;
          text-align: center;
          padding: 8px 10px;
          font-size: 12.5px;
        }
        .rb-card-tab {
          position: absolute;
          top: -14px;
          left: 14px;
          width: 30px;
          height: 26px;
          background: var(--green);
          color: #fff;
          font-family: 'Shippori Mincho', serif;
          font-weight: 700;
          font-size: 15px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 4px 4px 0 0;
          box-shadow: 0 2px 4px rgba(0,0,0,0.15);
        }
        .rb-stamp {
          position: absolute;
          top: 16px;
          right: 14px;
          width: 30px;
          height: 30px;
          border-radius: 50%;
          border: 1.5px solid var(--stamp);
          color: var(--stamp);
          font-weight: 700;
          font-size: 13px;
          display: flex;
          align-items: center;
          justify-content: center;
          transform: rotate(10deg);
          opacity: 0.85;
        }
        .rb-card-title {
          font-family: 'Shippori Mincho', serif;
          font-size: 20px;
          font-weight: 700;
          margin: 0 34px 12px 0;
        }
        .rb-list-block { margin-bottom: 10px; }
        .rb-list-label {
          font-size: 11px;
          color: var(--muted);
          letter-spacing: 0.05em;
          margin-bottom: 4px;
          border-bottom: 1px solid var(--line);
          padding-bottom: 2px;
        }
        .rb-list { list-style: none; margin: 0; padding: 0; }
        .rb-list li {
          display: flex;
          justify-content: space-between;
          font-size: 14px;
          padding: 3px 0;
          border-bottom: 1px dotted rgba(43,33,24,0.12);
        }
        .rb-list li:last-child { border-bottom: none; }
        .rb-amount { color: var(--muted); font-size: 13px; margin-left: 10px; white-space: nowrap; }
        .rb-video-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          color: var(--green-dark);
          text-decoration: none;
          font-weight: 500;
          margin-top: 4px;
        }
        .rb-video-link:hover { text-decoration: underline; }
        .rb-card-footer {
          display: flex;
          justify-content: flex-end;
          gap: 6px;
          margin-top: 14px;
          padding-top: 10px;
          border-top: 1px dashed var(--line);
        }
        .rb-confirm-row {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 13px;
          width: 100%;
          justify-content: flex-end;
        }
        .rb-icon-btn {
          background: none;
          border: none;
          cursor: pointer;
          color: var(--muted);
          padding: 6px;
          border-radius: 8px;
          display: flex;
          align-items: center;
        }
        .rb-icon-btn:hover { background: rgba(63,107,79,0.12); color: var(--green-dark); }
        .rb-add-row {
          background: none;
          border: 1.5px dashed var(--line);
          border-radius: 8px;
          padding: 7px 12px;
          font-size: 13px;
          color: var(--green-dark);
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-family: inherit;
        }
        .rb-fab {
          position: fixed;
          bottom: 22px;
          right: 22px;
          width: 58px;
          height: 58px;
          border-radius: 50%;
          background: var(--stamp);
          color: #fff;
          border: none;
          box-shadow: 0 4px 14px rgba(178,58,58,0.4);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          z-index: 20;
        }
        .rb-fab:hover { background: #9c3232; }
        .rb-empty {
          text-align: center;
          padding: 70px 20px;
          color: var(--muted);
        }
        .rb-empty svg { margin-bottom: 12px; opacity: 0.5; }
        .rb-empty-title {
          font-family: 'Shippori Mincho', serif;
          font-size: 18px;
          color: var(--ink);
          margin-bottom: 6px;
        }
        .rb-overlay {
          position: fixed;
          inset: 0;
          background: rgba(43,33,24,0.45);
          display: flex;
          align-items: flex-start;
          justify-content: center;
          padding: 30px 16px;
          overflow-y: auto;
          z-index: 30;
        }
        .rb-modal {
          background: var(--paper);
          border-radius: 14px;
          padding: 22px;
          width: 100%;
          max-width: 460px;
          box-shadow: 0 10px 40px rgba(0,0,0,0.3);
        }
        .rb-modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-family: 'Shippori Mincho', serif;
          font-size: 19px;
          font-weight: 700;
          margin-bottom: 18px;
        }
        .rb-field-label {
          font-size: 12px;
          color: var(--muted);
          margin-bottom: 6px;
          font-weight: 500;
        }
        .rb-field-label-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 6px;
        }
        .rb-field-label-row .rb-field-label { margin-bottom: 0; }
        .rb-mode-toggle {
          display: flex;
          border: 1.5px solid var(--line);
          border-radius: 8px;
          overflow: hidden;
        }
        .rb-mode-btn {
          background: var(--card);
          border: none;
          font-size: 11.5px;
          padding: 5px 9px;
          cursor: pointer;
          color: var(--muted);
          font-family: inherit;
        }
        .rb-mode-btn + .rb-mode-btn { border-left: 1.5px solid var(--line); }
        .rb-mode-btn-active { background: var(--green); color: #fff; }
        .rb-textarea {
          width: 100%;
          padding: 10px 11px;
          border-radius: 8px;
          border: 1.5px solid var(--line);
          background: var(--card);
          font-size: 13.5px;
          color: var(--ink);
          font-family: inherit;
          box-sizing: border-box;
          resize: vertical;
          line-height: 1.6;
        }
        .rb-bulk-hint {
          font-size: 11.5px;
          color: var(--muted);
          margin: 6px 0 10px;
        }
        .rb-add-row:disabled { opacity: 0.4; cursor: not-allowed; }
        .rb-input {
          width: 100%;
          padding: 9px 11px;
          border-radius: 8px;
          border: 1.5px solid var(--line);
          background: var(--card);
          font-size: 14px;
          color: var(--ink);
          font-family: inherit;
          box-sizing: border-box;
        }
        .rb-input-title {
          font-size: 17px;
          margin-bottom: 16px;
          font-family: 'Shippori Mincho', serif;
        }
        .rb-btn-primary {
          background: var(--green);
          color: #fff;
          border: none;
          padding: 10px 20px;
          border-radius: 9px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
        }
        .rb-btn-primary:hover { background: var(--green-dark); }
        .rb-btn-ghost {
          background: none;
          border: 1.5px solid var(--line);
          padding: 10px 18px;
          border-radius: 9px;
          font-size: 14px;
          cursor: pointer;
          color: var(--ink);
          font-family: inherit;
        }
        .rb-btn-danger {
          background: var(--stamp);
          color: #fff;
          border: none;
          padding: 7px 12px;
          border-radius: 8px;
          font-size: 13px;
          cursor: pointer;
          font-family: inherit;
        }
      `}</style>

      <div className="rb-header">
        <h1 className="rb-title">
          <span className="rb-title-stamp">帖</span>
          レシピ箱
        </h1>
        <div className="rb-controls">
          <div className="rb-mode-toggle rb-search-mode-toggle">
            <button
              type="button"
              className={searchMode === "name" ? "rb-mode-btn rb-mode-btn-active" : "rb-mode-btn"}
              onClick={() => {
                setSearchMode("name");
                setQuery("");
              }}
            >
              料理名で検索
            </button>
            <button
              type="button"
              className={searchMode === "ingredient" ? "rb-mode-btn rb-mode-btn-active" : "rb-mode-btn"}
              onClick={() => {
                setSearchMode("ingredient");
                setQuery("");
              }}
            >
              材料で検索
            </button>
          </div>
          <div className="rb-search-wrap">
            <Search size={16} />
            <input
              className="rb-search"
              placeholder={searchMode === "ingredient" ? "材料名で検索（例：じゃがいも）" : "料理名で検索"}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="rb-sort-wrap">
            <ArrowUpDown size={15} color="#8A7F6A" />
            <select className="rb-select" value={sortMode} onChange={(e) => setSortMode(e.target.value)}>
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loaded && sorted.length === 0 && (
        <div className="rb-empty">
          <ChefHat size={40} />
          <div className="rb-empty-title">
            {query ? "見つかりませんでした" : "まだレシピがありません"}
          </div>
          <div>{query ? "別のキーワードで探してみてください" : "右下の＋から最初のレシピを追加しましょう"}</div>
        </div>
      )}

      <div className="rb-grid">
        {sorted.map((r) => (
          <RecipeListItem key={r.id} recipe={r} onOpen={(rec) => setSelectedRecipeId(rec.id)} />
        ))}
      </div>

      <button className="rb-fab" onClick={() => setShowForm(true)} aria-label="レシピを追加">
        <Plus size={26} />
      </button>

      {showForm && (
        <RecipeForm initial={emptyForm()} onSave={handleSave} onCancel={() => setShowForm(false)} />
      )}

      {editingRecipe && (
        <RecipeForm
          initial={{
            id: editingRecipe.id,
            name: editingRecipe.name,
            ingredients: editingRecipe.ingredients.length ? editingRecipe.ingredients.map((r) => ({ ...r })) : [emptyRow()],
            seasonings: editingRecipe.seasonings.length ? editingRecipe.seasonings.map((r) => ({ ...r })) : [emptyRow()],
            videoUrl: editingRecipe.videoUrl || "",
          }}
          onSave={handleSave}
          onCancel={() => setEditingRecipe(null)}
        />
      )}

      {selectedRecipeId &&
        (() => {
          const rec = recipes.find((r) => r.id === selectedRecipeId);
          if (!rec) return null;
          return (
            <RecipeDetail
              recipe={rec}
              onClose={() => setSelectedRecipeId(null)}
              onEdit={(r) => {
                setSelectedRecipeId(null);
                setEditingRecipe(r);
              }}
              onDelete={handleDelete}
            />
          );
        })()}
    </div>
  );
}
