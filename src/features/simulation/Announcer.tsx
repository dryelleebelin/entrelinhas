import { useEffect, useRef, useState } from "react";

const SETTLE_MS = 600;

/** Anuncia o resultado ao leitor de tela quando a régua para, e nunca na abertura da página. */
export function Announcer({ message }: { message: string }) {
  const [announced, setAnnounced] = useState("");
  const previous = useRef(message);

  useEffect(() => {
    if (previous.current === message) return;
    const timer = setTimeout(() => {
      previous.current = message;
      setAnnounced(message);
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [message]);

  return (
    <p className="visually-hidden" role="status">
      {announced}
    </p>
  );
}
