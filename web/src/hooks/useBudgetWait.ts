import { useCallback, useEffect, useState } from "react";

/** The wait for query time, which is the user's and so holds whatever is asked next. */
export function useBudgetWait() {
  const [until, setUntil] = useState(0);
  const [passed, setPassed] = useState(0);
  useEffect(() => {
    if (until === 0) return;
    const timer = setTimeout(() => setPassed(until), Math.max(0, until - Date.now()));
    return () => clearTimeout(timer);
  }, [until]);
  return {
    /** Whether there is a deadline that has not passed. */
    waiting: until > passed,
    /** The last deadline that passed. */
    passed,
    wait: useCallback((deadline: number) => setUntil((previous) => Math.max(previous, deadline)), []),
  };
}

export type BudgetWait = ReturnType<typeof useBudgetWait>;
