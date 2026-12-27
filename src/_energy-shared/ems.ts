/** How wide a text is in em: broad letters, thin ones, capitals, the rest. */
export const emsOf = (text: string) =>
  text
    .split("")
    .reduce(
      (em, letter) =>
        em +
        (/[mwMW]/.test(letter)
          ? 0.87
          : /[\s.,'’!iIjlftr]/.test(letter)
            ? 0.3
            : letter === letter.toLowerCase()
              ? 0.57
              : 0.68),
      0,
    );
