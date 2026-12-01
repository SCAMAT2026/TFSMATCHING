import { describe, expect, test } from "bun:test";
import { partitaIvaValida, slugDa } from "../src/lib/dati";

describe("partita IVA", () => {
  test("valida", () => { expect(partitaIvaValida("01114601006")).toBe(true); expect(partitaIvaValida("00743110157")).toBe(true); });
  test("cifra di controllo errata o formato sbagliato", () => {
    expect(partitaIvaValida("01114601007")).toBe(false);
    expect(partitaIvaValida("1234567890")).toBe(false);
    expect(partitaIvaValida("IT01114601006")).toBe(false);
  });
});

describe("slug", () => {
  test("da titolo con accenti e simboli", () => {
    expect(slugDa("Laser – livello base!")).toBe("laser-livello-base");
    expect(slugDa("Più bellezza è qui")).toBe("piu-bellezza-e-qui");
  });
});
