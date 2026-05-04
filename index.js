
```javascript
const Anthropic = require("@anthropic-ai/sdk").default;
const readline = require("readline");

const client = new Anthropic();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

// Budget state
let budget = {
  income: 0,
  expenses: [],
  categories: {
    food: 0,
    transportation: 0,
    utilities: 0,
    entertainment: 0,
    healthcare: 0,
    shopping: 0,
    education: 0,
    other: 0,
  },
};

// Conversation history for multi-turn conversation
let conversationHistory = [];

function formatBudgetSummary() {
  const totalExpenses = budget.expenses.reduce((sum, exp) => sum + exp.amount, 0);
  const remaining = budget.income - totalExpenses;

  let summary = `\n📊 PRESUPUESTO ACTUAL:\n`;
  summary += `Ingresos: $${budget.income.toFixed(2)}\n`;
  summary += `Total Gastos: $${totalExpenses.toFixed(2)}\n`;
  summary += `Saldo Restante: $${remaining.toFixed(2)}\n\n`;

  summary += `DESGLOSE POR CATEGORÍA:\n`;
  for (const [category, amount] of Object.entries(budget.categories)) {
    if (amount > 0) {
      const percentage = ((amount / budget.income) * 100).toFixed(1);
      summary += `  ${category}: $${amount.toFixed(2)} (${percentage}%)\n`;
    }
  }

  if (budget.expenses.length > 0) {
    summary += `\nÚLTIMOS GASTOS:\n`;
    budget.expenses.slice(-3).forEach((exp) => {
      summary += `  - ${exp.description}: $${exp.amount.toFixed(2)} (${exp.category})\n`;
    });
  }

  return summary;
}

function processUserInput(userMessage) {
  // Parse user input for direct commands
  const lowerMessage = userMessage.toLowerCase();

  if (lowerMessage.includes("ingreso") || lowerMessage.includes("income")) {
    const amounts = userMessage.match(/\$?(\d+(?:\.\d{2})?)/g);
    if (amounts) {
      const amount = parseFloat(amounts[0].replace("$", ""));
      budget.income = amount;
      return `✅ Ingreso mensual establecido en $${amount.toFixed(2)}`;
    }
  }

  if (lowerMessage.includes("gasto") || lowerMessage.includes("expense")) {
    const amounts = userMessage.match(/\$?(\d+(?:\.\d{2})?)/g);
    if (amounts) {
      const amount = parseFloat(amounts[0].replace("$", ""));
      // Extract category or default to 'other'
      let category = "other";
      const categories = Object.keys(budget.categories);
      for (const cat of categories) {
        if (lowerMessage.includes(cat)) {
          category = cat;
          break;
        }
      }

      // Extract description
      const descriptionMatch = userMessage.match(/(?:de|para|en|por)\s+(.+?)(?:\$|\d|$)/i);
      const description = descriptionMatch ? descriptionMatch[1].trim() : "Gasto";

      budget.expenses.push({
        amount,
        category,
        description,
        date: new Date().toLocaleDateString(),
      });

      budget.categories[category] += amount;
      return `✅ Gasto registrado: ${description} - $${amount.toFixed(2)} (${category})`;
    }
  }

  if (
    lowerMessage.includes("resumen") ||
    lowerMessage.includes("summary") ||
    lowerMessage.includes("estado")
  ) {
    return formatBudgetSummary();
  }

  if (
    lowerMessage.includes("ayuda") ||
    lowerMessage.includes("help") ||
    lowerMessage.includes("?")
  ) {
    return `COMANDOS DISPONIBLES:
1. Establecer ingreso: "Tengo un ingreso de $3000"
2. Registrar gasto: "Gasto de $50 en comida"
3. Ver resumen: "Muestra mi presupuesto"
4. Análisis: "Analiza mis gastos"
5. Consejos: "Dame consejos de ahorro"
6. Proyección: "Proyecta mis gastos para el año"`;
  }

  return null;
}

async function chat(userMessage) {
  // First try to process as direct command
  const directResponse = processUserInput(userMessage);
  if (directResponse) {
    console.log("\n🤖 Asistente:", directResponse);
    return;
  }

  // Add user message to conversation history
  conversationHistory.push({
    role: "user",
    content: userMessage,
  });

  const systemPrompt = `Eres un asistente experto en finanzas personales y presupuesto. Tu rol es ayudar al usuario a:
1. Registrar ingresos y gastos
2. Analizar patrones de gasto
3. Proporcionar consejos de ahorro
4. Hacer proyecciones financieras
5. Categorizar gastos automáticamente

Estado actual del presupuesto:
${formatBudgetSummary()}

Responde de manera amigable, concisa y práctica. Si el usuario quiere registrar un gasto o ingreso, extrae la información y confirma la acción.
Cuando analices gastos, sugiere áreas de mejora. Se específico con números y porcentajes.`;

  try {
    const response = await client.messages.create({
      model: "claude-3-5-sonnet-20241022",
      max_tokens: