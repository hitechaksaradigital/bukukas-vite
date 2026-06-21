import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { db } from "../db";
import { transactions, categories, accounts } from "../db/schema";
import { eq, desc, sql, and, SQL } from "drizzle-orm";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve static files in production
if (process.env.NODE_ENV === "production") {
  app.use(express.static(path.join(__dirname, "../../dist")));
}

// Health check
app.get("/api/health", async (_req, res) => {
  try {
    await db.execute(sql`select 1`);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false });
  }
});

// Get accounts
app.get("/api/accounts", async (_req, res) => {
  const rows = await db.select().from(accounts).orderBy(accounts.name);
  res.json({ accounts: rows });
});

// Get categories
app.get("/api/categories", async (_req, res) => {
  const rows = await db.select().from(categories).orderBy(categories.name);
  res.json({ categories: rows });
});

// Get stats
app.get("/api/stats", async (_req, res) => {
  const [incomeResult, expenseResult, txCount] = await Promise.all([
    db
      .select({ total: sql<number>`coalesce(sum(amount), 0)::int` })
      .from(transactions)
      .where(eq(transactions.type, "income")),
    db
      .select({ total: sql<number>`coalesce(sum(amount), 0)::int` })
      .from(transactions)
      .where(eq(transactions.type, "expense")),
    db.select({ count: sql<number>`count(*)::int` }).from(transactions),
  ]);

  res.json({
    totalIncome: incomeResult[0]?.total ?? 0,
    totalExpense: expenseResult[0]?.total ?? 0,
    totalTransactions: txCount[0]?.count ?? 0,
  });
});

// Get transactions
app.get("/api/transactions", async (req, res) => {
  const page = Math.max(1, Number(req.query.page || "1"));
  const perPage = 10;
  const offset = (page - 1) * perPage;

  const categoryId = req.query.categoryId as string | undefined;
  const accountId = req.query.accountId as string | undefined;
  const type = req.query.type as string | undefined;

  const conditions: SQL[] = [];
  if (categoryId) {
    conditions.push(eq(transactions.categoryId, Number(categoryId)));
  }
  if (accountId) {
    conditions.push(eq(transactions.accountId, Number(accountId)));
  }
  if (type && (type === "income" || type === "expense" || type === "transfer")) {
    conditions.push(eq(transactions.type, type));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, countResult] = await Promise.all([
    db
      .select({
        id: transactions.id,
        date: transactions.date,
        description: transactions.description,
        amount: transactions.amount,
        type: transactions.type,
        categoryName: categories.name,
        categoryIcon: categories.icon,
        accountName: accounts.name,
        isRecurring: transactions.isRecurring,
        hasAttachment: transactions.hasAttachment,
        fromAccountId: transactions.fromAccountId,
        toAccountId: transactions.toAccountId,
      })
      .from(transactions)
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .leftJoin(accounts, eq(transactions.accountId, accounts.id))
      .where(whereClause)
      .orderBy(desc(transactions.date))
      .limit(perPage)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(transactions)
      .where(whereClause),
  ]);

  // For transfer transactions, fetch account names for from/to
  const enrichedRows = await Promise.all(
    rows.map(async (row) => {
      let fromAccountName: string | null = null;
      let toAccountName: string | null = null;

      if (row.type === "transfer") {
        if (row.fromAccountId) {
          const fromAcc = await db
            .select({ name: accounts.name })
            .from(accounts)
            .where(eq(accounts.id, row.fromAccountId))
            .limit(1);
          fromAccountName = fromAcc[0]?.name ?? null;
        }
        if (row.toAccountId) {
          const toAcc = await db
            .select({ name: accounts.name })
            .from(accounts)
            .where(eq(accounts.id, row.toAccountId))
            .limit(1);
          toAccountName = toAcc[0]?.name ?? null;
        }
      }

      return {
        ...row,
        date: row.date.toISOString(),
        fromAccountName,
        toAccountName,
      };
    })
  );

  res.json({
    transactions: enrichedRows,
    totalCount: countResult[0]?.count ?? 0,
    page,
    perPage,
  });
});

// Create transaction
app.post("/api/transactions", async (req, res) => {
  try {
    const body = req.body;
    const { type, amount, description, date, categoryId, accountId, fromAccountId, toAccountId } = body;

    if (!type || !amount || !description) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const [inserted] = await db
      .insert(transactions)
      .values({
        type,
        amount: Number(amount),
        description,
        date: new Date(date || Date.now()),
        categoryId: categoryId ? Number(categoryId) : null,
        accountId: accountId ? Number(accountId) : null,
        fromAccountId: type === "transfer" ? Number(fromAccountId) : null,
        toAccountId: type === "transfer" ? Number(toAccountId) : null,
        isRecurring: body.isRecurring ? 1 : 0,
        hasAttachment: body.hasAttachment ? 1 : 0,
        notes: body.notes || null,
      })
      .returning();

    res.status(201).json({ transaction: inserted });
  } catch (err) {
    console.error("Error creating transaction:", err);
    res.status(500).json({ error: "Failed to create transaction" });
  }
});

// SPA fallback for production
if (process.env.NODE_ENV === "production") {
  app.get("*", (_req, res) => {
    res.sendFile(path.join(__dirname, "../../dist/index.html"));
  });
}

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
