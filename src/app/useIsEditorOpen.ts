import { useLocation } from 'react-router'

const editorPath = /^\/(blocks|applique|quilts)\/./

export function isEditorPath(path: string): boolean {
  return editorPath.test(path)
}

export function useIsEditorOpen(): boolean {
  return isEditorPath(useLocation().pathname)
}
