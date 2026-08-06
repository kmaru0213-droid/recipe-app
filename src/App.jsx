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
      const raw = localStorage
