import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { subscribeLoading } from "../api/client";

export default function TopProgressBar({ active = false }) {
  const location = useLocation();
  const [apiLoading, setApiLoading] = useState(false);
  const [routeTransition, setRouteTransition] = useState(false);

  useEffect(() => {
    return subscribeLoading((isBusy) => {
      setApiLoading(isBusy);
    });
  }, []);

  useEffect(() => {
    const startTimer = window.setTimeout(() => {
      setRouteTransition(true);
    }, 0);
    const stopTimer = window.setTimeout(() => {
      setRouteTransition(false);
    }, 260);
    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(stopTimer);
    };
  }, [location.pathname]);

  const isVisible = active || apiLoading || routeTransition;

  return (
    <div
      className={isVisible ? "top-progress-bar top-progress-bar--active" : "top-progress-bar"}
      role="progressbar"
      aria-hidden={!isVisible}
      aria-label="Loading"
    >
      <div className="top-progress-bar__fill" />
    </div>
  );
}
