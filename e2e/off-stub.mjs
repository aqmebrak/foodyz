import http from "node:http";

/** Stands in for Open Food Facts, so that e2e runs don't depend on it (see playwright.config.ts). */

const nutriments = { "energy-kcal_100g": 340, proteins_100g: 10, salt_100g: 0.01 };
let searches = 0;

http
  .createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    const send = (status, body) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    if (url.pathname === "/api/v3.6/product/3017620422003") {
      return send(200, {
        product: {
          product_name_fr: "Pâte à tartiner E2E",
          brands: "Testeur",
          quantity: "400 g",
          product_quantity: "400",
          product_quantity_unit: "g",
        },
      });
    }
    if (url.pathname === "/api/v2/search") {
      // The real search often refuses under load: the first call here always does.
      if (++searches === 1) return send(503, {});
      const codes = (url.searchParams.get("code") ?? "").split(",");
      return send(200, {
        products: codes
          .filter((c) => c === "3760000000024")
          .map((code) => ({
            code,
            product_name: "Farine",
            quantity: "1 kg",
            product_quantity: 1000,
            product_quantity_unit: "g",
            nutriments,
          })),
      });
    }
    return send(url.pathname === "/" ? 200 : 404, {});
  })
  .listen(4010);
