"use client";

import { useEffect, useState } from "react";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppTextarea from "@/components/ui-app/AppTextarea";
import { getConfig, listConfigKey, setConfig } from "@/lib/api";

export default function EditConfig() {
  const [configKeys, setConfigKeys] = useState<string[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [editKey, setEditKey] = useState("");
  const [editValue, setEditValue] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");

  useEffect(() => {
    void loadKeys();
  }, []);

  async function loadKeys() {
    const keys = await listConfigKey();
    setConfigKeys(keys);
  }

  async function handleEdit(key: string) {
    const value = await getConfig(key);
    setEditKey(key);
    setEditValue(JSON.stringify(value, null, 2));
    setIsEditing(true);
  }

  async function handleEnter() {
    let value: unknown;
    try {
      value = JSON.parse(editValue);
    } catch {
      alert("Invalid JSON");
      return;
    }
    await setConfig(editKey, value);
    setIsEditing(false);
  }

  function handleAdd() {
    setNewKey("");
    setNewValue("");
    setIsAdding(true);
  }

  async function handleAddEnter() {
    if (newKey.trim() === "") {
      alert("Empty key");
      return;
    }
    if (configKeys.includes(newKey)) {
      alert("key already exists");
      return;
    }
    let value: unknown;
    try {
      value = JSON.parse(newValue);
    } catch {
      alert("Invalid JSON");
      return;
    }
    await setConfig(newKey, value);
    setIsAdding(false);
    await loadKeys();
  }

  return (
    <div className="flex items-start gap-6 flex-wrap">
      <div className="flex flex-col gap-3 min-w-60 max-w-80">
        <div>
          <div className="flex flex-col items-stretch gap-2">
            {configKeys.map((key) => (
              <div key={key} className="flex items-center gap-3 flex-wrap">
                <span>{key}</span>
                <AppButton size="xs" onClick={() => handleEdit(key)}>
                  編集
                </AppButton>
              </div>
            ))}
          </div>
        </div>
        <AppButton size="sm" className="self-start" onClick={handleAdd}>
          追加
        </AppButton>
      </div>

      <div className="flex-1 min-w-80">
        <div className="flex flex-col gap-4">
          {isAdding && (
            <div className="border rounded-md p-4">
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold">Key:</span>
                  <AppInput
                    value={newKey}
                    onChange={(event) => setNewKey(event.target.value)}
                  />
                </div>
                <div>
                  <p className="font-bold mb-2">Value:</p>
                  <AppTextarea
                    value={newValue}
                    onChange={(event) => setNewValue(event.target.value)}
                    className="min-h-80 resize"
                  />
                </div>
                <div className="flex gap-2">
                  <AppButton size="sm" onClick={handleAddEnter}>
                    入力
                  </AppButton>
                  <AppButton size="sm" onClick={() => setIsAdding(false)}>
                    キャンセル
                  </AppButton>
                </div>
              </div>
            </div>
          )}

          {isEditing && (
            <div className="border rounded-md p-4">
              <div className="flex flex-col gap-3">
                <p>
                  <span className="font-bold">Key:</span> {editKey}
                </p>
                <div>
                  <p className="font-bold mb-2">Value:</p>
                  <AppTextarea
                    value={editValue}
                    onChange={(event) => setEditValue(event.target.value)}
                    className="min-h-80 resize"
                  />
                </div>
                <div className="flex gap-2">
                  <AppButton size="sm" onClick={handleEnter}>
                    入力
                  </AppButton>
                  <AppButton size="sm" onClick={() => setIsEditing(false)}>
                    キャンセル
                  </AppButton>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
