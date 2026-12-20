import { useEffect, useRef, useState } from "react";

export default function useRequest() {
  const active = useRef(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => active.current?.abort(), []);

  function cancel() {
    active.current?.abort();
    active.current = null;
    setLoading(false);
    setError("");
  }

  async function run(send, onSuccess) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    setError("");
    try {
      const result = await send(controller.signal);
      if (!controller.signal.aborted) onSuccess(result);
    } catch (err) {
      if (!controller.signal.aborted) setError(err.message);
    } finally {
      if (!controller.signal.aborted) {
        active.current = null;
        setLoading(false);
      }
    }
  }

  return { loading, error, run, cancel };
}
