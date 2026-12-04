import { describe, expect, it } from "vitest";
import { customerSummary } from "./customer";

describe("customerSummary", () => {
  it("arma la ficha con los datos clave del cliente", () => {
    expect(
      customerSummary({
        userID: 962881,
        Nombre: "Juan",
        Apellidos: "Pérez",
        contact_telephone: { order: 1, value: ["+5355555555", "+5366666666"] },
        email: "juan@x.com",
        País: "Cuba",
        Confiabilidad: "Alta",
        "tuBolsillo Habilitado": true,
        otro: "x",
      }),
    ).toEqual({
      identified: true,
      name: "Juan Pérez",
      id: "962881",
      phones: ["+5355555555", "+5366666666"],
      email: "juan@x.com",
      highlights: [
        { label: "País", value: "Cuba" },
        { label: "Confiabilidad", value: "Alta" },
        { label: "tuBolsillo", value: "Sí" },
      ],
    });
  });

  it("sin cliente: no identificado", () => {
    expect(customerSummary(undefined)).toMatchObject({ identified: false, name: null, phones: [] });
  });
});
