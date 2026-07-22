"use client";

import { useEffect, useRef } from "react";
import type { AppEventKind, AppEventMessage, AppEventModel, ModelEventMap } from "./app-event";
import { subscribeAppEvent, subscribeRawAppEvent } from "./app-event-service";

export function useAppModelEvent<M extends AppEventModel>(
  model: M,
  handler: (kind: AppEventKind, data: ModelEventMap[M], appEventId: number) => void
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    return subscribeAppEvent(model, (kind, data, appEventId) => {
      handlerRef.current(kind, data, appEventId);
    });
  }, [model]);
}

export function useRawAppEvent(handler: (message: AppEventMessage) => void): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    return subscribeRawAppEvent((message) => {
      handlerRef.current(message);
    });
  }, []);
}
