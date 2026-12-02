// ══════════════════════════════════════════════════════════════════════
// QUÓRUM DE LA ASAMBLEA (votacion-pantalla y resultados-vivo)
//
// Ley 675 de 2001, art. 45: la asamblea sesiona con propietarios que representen
// "por lo menos, más de la mitad de los coeficientes de propiedad". Es decir,
// el quórum exige ESTRICTAMENTE MÁS del coeficiente requerido: exactamente el
// 50 % no alcanza.
//
// El coeficiente requerido sale de edificios_publico (campo coeficienteQuorum,
// por si el reglamento exige uno mayor). Si no existe, no se puede leer o es
// menor que el mínimo legal, se usa el 50 %.
// ══════════════════════════════════════════════════════════════════════

export const QUORUM_POR_DEFECTO = 0.5

export async function leerQuorumEdificio(db, { ref, get }, edificio) {
  try {
    const snap = await get(ref(db, 'edificios_publico'))
    let valor
    snap.forEach((hijo) => {
      const d = hijo.val() || {}
      if (hijo.key === edificio || d.edificioId === edificio) valor = d.coeficienteQuorum
    })
    const n = parseFloat(valor)
    // El reglamento puede exigir más, nunca menos de la mitad
    if (n >= QUORUM_POR_DEFECTO && n < 1) return n
  } catch (err) {
    console.warn('Sin acceso a edificios_publico; quórum por defecto (50 %):', err.message)
  }
  return QUORUM_POR_DEFECTO
}

// Porcentaje de avance hacia el quórum. Solo marca 100 % cuando hay quórum
// (coeficiente presente estrictamente mayor que el requerido); antes, como
// máximo 99 % y sin redondear hacia arriba.
export function porcentajeQuorum(coefPresente, coefRequerido) {
  if (!(coefRequerido > 0)) return 0
  const r = (x) => Math.round(x * 1e9) / 1e9 // evita ruido de decimales al sumar (0,1 + 0,2 …)
  if (r(coefPresente) > r(coefRequerido)) return 100
  return Math.max(0, Math.min(99, Math.floor((coefPresente / coefRequerido) * 100)))
}
