import "./globals.css";
export const metadata = { title: "Revisão Residência", description: "Cronograma de estudos, revisões espaçadas SM-2, simulados e tempo de estudo para residência médica" };
export default function Layout({ children }) {
  return <html lang="pt-BR"><head>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Caveat:wght@500&display=swap" />
  </head><body>{children}</body></html>;
}
