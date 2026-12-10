import { useEffect, useRef, useState } from 'react'

/**
 * Campo de búsqueda con espera: el input se actualiza en cada tecla, pero
 * `onCommit` (que dispara el pedido a la API) corre recién cuando el admin
 * deja de escribir. `committed` es el valor ya aplicado (ej. el de la URL).
 */
export function useDebouncedSearch(
  committed: string,
  onCommit: (value: string) => void,
  delayMs = 350,
) {
  const [input, setInput] = useState(committed)
  const onCommitRef = useRef(onCommit)
  useEffect(() => {
    onCommitRef.current = onCommit
  })

  // Si el valor aplicado cambia desde afuera (botón "atrás", limpiar filtros).
  useEffect(() => {
    setInput(committed)
  }, [committed])

  useEffect(() => {
    if (input.trim() === committed.trim()) return
    const timer = setTimeout(() => onCommitRef.current(input.trim()), delayMs)
    return () => clearTimeout(timer)
  }, [input, committed, delayMs])

  return [input, setInput] as const
}
