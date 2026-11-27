export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      /* KANAF-ORD-0022 أ-1: مرحلة اللوح من 744 (آيباد ميني رأسياً) لا من 768 الافتراضية.
         وأعرض هاتف مقيس 430، فلا أثر لهذا على الهاتف. */
      screens: { md: "744px" },
    },
  },
  plugins: [],
};
