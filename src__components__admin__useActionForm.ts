"use client";

import { useActionState, useEffect, useRef, useTransition, type FormEvent } from "react";
import { initialResult, type ActionResult } from "@/lib/admin/result";

/**
 * Runs a server action from onSubmit instead of <form action>, so React does not reset the form
 * afterwards: what the admin typed stays put when a save fails validation. Pass onSuccess to clear
 * "add new" forms after a successful save.
 */
export function useActionForm(action: (prev: ActionResult, fd: FormData) => Promise<ActionResult>, opts: { onSuccess?: (form: HTMLFormElement | null) => void } = {}) {
  const [state, dispatch] = useActionState(action, initialResult);
  const [pending, start] = useTransition();
  const formRef = useRef<HTMLFormElement | null>(null);
  const onSuccess = useRef(opts.onSuccess);
  onSuccess.current = opts.onSuccess;
  useEffect(() => {
    if (state.ok) onSuccess.current?.(formRef.current);
  }, [state]);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    formRef.current = e.currentTarget;
    const fd = new FormData(e.currentTarget);
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (submitter?.name) fd.set(submitter.name, submitter.value);
    start(() => dispatch(fd));
  };
  return { state, pending, onSubmit };
}
