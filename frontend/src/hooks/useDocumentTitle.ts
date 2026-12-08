import { useEffect } from 'react'

const APP_NAME = 'Taskly'

/**
 * Sets the browser tab title, e.g. "Website Redesign · Taskly".
 * Pass undefined while data loads to keep the plain app name.
 */
export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME
  }, [title])
}
