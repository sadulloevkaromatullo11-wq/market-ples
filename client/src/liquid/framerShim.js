export const ControlType = new Proxy({}, { get: () => 'control' })

export function addPropertyControls() {}

export function useIsStaticRenderer() {
  return false
}
