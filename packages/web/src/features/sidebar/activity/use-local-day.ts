import { useEffect, useState } from "react";
import { localDay, shiftDay } from "./groups";

export function useLocalDay() {
  const [day, setDay] = useState(() => localDay(Date.now()));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      clearTimeout(timer);
      const now = Date.now();
      const today = localDay(now);
      setDay(today);
      timer = setTimeout(schedule, shiftDay(today, 1) - now);
    }

    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, []);

  return day;
}
