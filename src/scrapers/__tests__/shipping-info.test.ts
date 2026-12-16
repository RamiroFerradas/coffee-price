import { describe, expect, it, vi } from "vitest";
import { detectStoreShipping, extractShippingFromHtml } from "../shipping-info";
import { getStore } from "../stores";

describe("extractShippingFromHtml", () => {
  const national: [name: string, html: string, threshold: number][] = [
    [
      "Manifiesto header",
      `<div class="top"><span>ENVÍO GRATIS desde $ 110.000 🔥 10% OFF en SUSCRIPCIONES con el código SUS10 🔥</span></div>`,
      110000,
    ],
    [
      "Ruffo header",
      `<li class="html custom"><strong>ENVIOS GRATIS POR COMPRAS MAYORES A $150.000 3 CUOTAS SIN INTERÉS</strong></li>`,
      150000,
    ],
    [
      "Momo header",
      `<div class="js-adbar-slide"> Envíos gratis a todo el país &gt; $77.000 </div>`,
      77000,
    ],
    [
      "Puerto Blest cart bar",
      `<div class="ship-free-rest-text"> Envío gratis superando los $65.000,00 </div>`,
      65000,
    ],
    [
      "Fuego cart bar",
      `<div>Envío gratis superando los $82.000</div>`,
      82000,
    ],
    [
      "Bruno Brown header",
      `<span class="adbar-message"> ENVÍO GRATIS A PARTIR DE $99.999 A TODO EL PAÍS </span>`,
      99999,
    ],
    [
      "El Club del Café footer",
      `<p>Envío gratis desde $60.000 a todo el país, y siempre en kilos y combos.</p>`,
      60000,
    ],
    [
      "Café Delirante product announcement",
      `<p>Envíos a todo el país. Gratis a partir de $80.000</p>`,
      80000,
    ],
    [
      "Flat & White cart prompt with markup",
      `<p>🚚 Agregá <strong>$ 90.000</strong> más para envío gratis</p>`,
      90000,
    ],
    [
      "Cofi Jaus cart progress with numeric entity",
      `<span>Estás a <bdi><span>&#36;</span>&nbsp;100.000,00</bdi> del envío gratis</span>`,
      100000,
    ],
  ];

  for (const [name, html, threshold] of national) {
    it(`extracts the national threshold from ${name}`, () => {
      expect(extractShippingFromHtml(html)).toEqual({
        freeShippingFrom: threshold,
        shippingPolicy: `Envío gratis desde $${threshold.toLocaleString("en-US").replace(/,/g, ".")}`,
      });
    });
  }

  it("ignores regional thresholds because there is no single national number", () => {
    const regional = [
      `<div>ENVIOS GRATIS A CABA DESDE $105.000</div>`,
      `<div>ENVIOS GRATIS A GBA DESDE $135.000</div>`,
      `<span>Envío gratis a partir de $70.000 (CABA y GBA)</span>`,
      `<div><h3>ENVÍOS GRATIS EN CABA</h3><p>Para compras desde $50.000-.</p></div>`,
      `<div>Envío gratis en CABA desde $60.000</div>`,
    ];
    for (const html of regional) {
      expect(extractShippingFromHtml(html), html).toBeNull();
    }
  });

  it("ignores a weight-based free-shipping rule with no spend threshold", () => {
    expect(
      extractShippingFromHtml(
        `<span data-title="Envío GRATIS TODA ARGENTINA en compras mayores a 2kg">Envío GRATIS TODA ARGENTINA en compras mayores a 2kg</span>`,
      ),
    ).toBeNull();
  });

  it("does not borrow an installment minimum from a nearby banner", () => {
    expect(
      extractShippingFromHtml(
        `<section>Envío Gratis con tu compra mínima 3 Cuotas sin interés En compras superiores a $160.000 Promociones bancarias</section>`,
      ),
    ).toBeNull();
  });

  it("ignores a threshold that only lives inside scripts or without a number", () => {
    expect(
      extractShippingFromHtml(
        `<script>var copy = "Envío gratis desde $50.000";</script><p>Envío gratis condicional</p>`,
      ),
    ).toBeNull();
  });

  it("keeps the first valid threshold in page order", () => {
    const html = `<header>Envío gratis desde $110.000</header><footer>Envío gratis desde $90.000</footer>`;
    expect(extractShippingFromHtml(html)?.freeShippingFrom).toBe(110000);
  });
});

describe("detectStoreShipping", () => {
  it("skips MercadoLibre stores where shipping is per-product", async () => {
    const fetcher = vi.fn(async () => `<p>Envío gratis desde $60.000</p>`);
    const result = await detectStoreShipping(getStore("indiosverdes"), null, fetcher);
    expect(result).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("tries the product page when the store home has no threshold", async () => {
    const fetcher = vi.fn(async (url: string) =>
      url === "https://cafedelirante.com.ar"
        ? `<p>Enviados a todo el país</p>`
        : `<p>Envíos a todo el país. Gratis a partir de $80.000</p>`,
    );
    const result = await detectStoreShipping(
      getStore("cafedelirante"),
      "https://cafedelirante.com.ar/tienda/cafe/cafe-de-peru/",
      fetcher,
    );
    expect(result).toEqual({
      freeShippingFrom: 80000,
      shippingPolicy: "Envío gratis desde $80.000",
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("ignores a product URL from another origin", async () => {
    const fetcher = vi.fn(async () => `<p>Sin datos</p>`);
    const result = await detectStoreShipping(
      getStore("cafedelirante"),
      "https://example.com/producto",
      fetcher,
    );
    expect(result).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith("https://cafedelirante.com.ar");
  });

  it("falls back to null when fetching fails", async () => {
    const fetcher = vi.fn(async () => {
      throw new Error("timeout");
    });
    await expect(
      detectStoreShipping(getStore("manifiesto"), null, fetcher),
    ).resolves.toBeNull();
  });
});
