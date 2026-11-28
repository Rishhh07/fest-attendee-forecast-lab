import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from "react";

export function usePersistentState<T>(
  key: string,
  initialValue: T,
  isValid: (value: unknown) => value is T,
) {
  const [value, setValue] = useState(initialValue);
  const [ready, setReady] = useState(false);
  const [writeEnabled, setWriteEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(key);
      if (saved !== null) {
        const parsed: unknown = JSON.parse(saved);
        if (isValid(parsed)) {
          setValue(parsed);
        } else {
          setWriteEnabled(false);
          setError(`Saved ${key} data has an unexpected shape. Edit the data to replace it.`);
        }
      }
    } catch (loadError) {
      setWriteEnabled(false);
      setError(
        `Could not read saved ${key} data: ${loadError instanceof Error ? loadError.message : String(loadError)}`,
      );
    } finally {
      setReady(true);
    }
  }, [isValid, key]);

  useEffect(() => {
    if (!ready || !writeEnabled) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      setError(null);
    } catch (saveError) {
      setError(
        `Could not save ${key} data: ${saveError instanceof Error ? saveError.message : String(saveError)}`,
      );
    }
  }, [key, ready, value, writeEnabled]);

  const updateValue: Dispatch<SetStateAction<T>> = useCallback((nextValue) => {
    setWriteEnabled(true);
    setValue(nextValue);
  }, []);

  return { value, setValue: updateValue, error };
}
