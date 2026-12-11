# Revisão Residência (Next.js + Notion + SM-2)

## 1. Crie o banco no Notion
Crie um banco (Database) com as colunas: **Assunto** (Title), **Grande Área** (Select: Clínica, Cirurgia, GO, Pediatria, Preventiva), **Semana** (Select ou Number), **Status** (Status ou Select, com as opções *A Estudar*, *Em Revisão*, *Dominado*), **Último Estudo** (Date), **Próxima Revisão** (Date), **Repetições** (Number), **Intervalo (dias)** (Number), **Ease Factor** (Number). Se seus nomes forem diferentes, ajuste na aba *Configurar* do app.

## 2. Conecte a integração
Em notion.so/my-integrations crie uma **Internal Integration** e copie o token. No banco: `···` → *Conexões* → adicione a integração. O Database ID é o trecho de 32 caracteres na URL do banco (colar a URL inteira também funciona).

## 3. Rode no computador
```
npm install
cp .env.example .env.local   # opcional: preencha token e ID aqui
npm run dev
```
Abra http://localhost:3000, vá em *Configurar*, salve e use *Importar cronograma em lote*.

## 4. (Opcional) Suba na Vercel
Envie a pasta para um repositório no GitHub, importe na vercel.com e defina `NOTION_TOKEN` e `NOTION_DATABASE_ID` em *Environment Variables*. Assim o token fica só no servidor.
