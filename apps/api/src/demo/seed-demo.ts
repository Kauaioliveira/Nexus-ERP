import { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FiscalModel, PaymentMethod, PrismaClient, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { AppModule } from '../app.module';
import { CustomersService } from '../modules/customers/customers.service';
import { FinancialService } from '../modules/financial/financial.service';
import { PurchasesService } from '../modules/purchases/purchases.service';
import { SalesService } from '../modules/sales/sales.service';
import { assertDemoDatabase, clearBusinessData } from './demo-reset';
import { DEMO_ADMIN_EMAIL, DEMO_OPERATOR_EMAIL, isDemoMode } from './demo-mode';

// Popula o banco com dados FICTICIOS para demonstracao e desenvolvimento:
// categorias, produtos, fornecedores, clientes, compras recebidas, vendas
// espalhadas pelos ultimos 30 dias e algumas despesas. Passa pelos mesmos
// services da API, entao estoque, custo medio e financeiro ficam coerentes.
//
// Uso:
//   npm run seed:demo --workspace=apps/api   desenvolvimento, so em banco sem vendas
//   node dist/demo/seed-demo.js --reset      demonstracao publica: apaga e recria tudo

const prisma = new PrismaClient();
const DAY = 86_400_000;

// Gerador pseudoaleatorio com semente fixa: a demo sai sempre igual.
let seed = 42;
function random(): number {
  seed = (seed * 1_103_515_245 + 12_345) % 2 ** 31;
  return seed / 2 ** 31;
}
const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)];

async function main() {
  const reset = process.argv.includes('--reset');
  if (reset) {
    await assertDemoDatabase(prisma);
  } else if (process.env.NODE_ENV === 'production') {
    throw new Error('seed-demo nao roda com NODE_ENV=production.');
  } else if ((await prisma.sale.count()) > 0) {
    console.log('O banco ja tem vendas; seed de demonstracao ignorado.');
    return;
  }

  const accounts = demoAccounts();
  const passwordHash = await argon2.hash(accounts.password);
  const [admin] = await Promise.all(
    accounts.users.map(({ email, name, role }) =>
      prisma.user.upsert({
        where: { email },
        // Fora da demonstracao, um usuario que ja existe fica como esta.
        update: reset ? { name, role, active: true, passwordHash } : {},
        create: { email, name, role, passwordHash },
      }),
    ),
  );

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  try {
    // So apaga depois que a aplicacao subiu: se faltar configuracao, a
    // demonstracao anterior continua no ar.
    if (reset) await clearBusinessData(prisma);
    await populate(app, admin.id);
  } finally {
    await app.close();
  }
  console.log(
    `Dados de demonstracao criados. Login: ${accounts.users.map((user) => user.email).join(' / ')}`,
  );
}

function demoAccounts() {
  if (isDemoMode()) {
    const password = process.env.DEMO_PASSWORD;
    if (!password) throw new Error('Defina DEMO_PASSWORD.');
    return {
      password,
      users: [
        { email: DEMO_ADMIN_EMAIL, name: 'Visitante Administrador', role: Role.ADMIN },
        { email: DEMO_OPERATOR_EMAIL, name: 'Visitante Caixa', role: Role.OPERATOR },
      ],
    };
  }
  return {
    password: process.env.SEED_ADMIN_PASSWORD ?? 'TrocarEssaSenha123',
    users: [
      {
        email: process.env.SEED_ADMIN_EMAIL ?? 'admin@nexuserp.local',
        name: process.env.SEED_ADMIN_NAME ?? 'Administrador',
        role: Role.ADMIN,
      },
      { email: 'caixa@nexuserp.local', name: 'Operador de Caixa', role: Role.OPERATOR },
    ],
  };
}

async function populate(app: INestApplicationContext, adminId: string) {
  const purchases = app.get(PurchasesService);
  const sales = app.get(SalesService);
  const customersService = app.get(CustomersService);
  const financial = app.get(FinancialService);

  const [mercearia, bebidas, limpeza] = await Promise.all(
    ['Mercearia', 'Bebidas', 'Limpeza'].map((name) => prisma.category.create({ data: { name } })),
  );

  const [distribuidora, atacado] = await Promise.all([
    prisma.supplier.create({
      data: {
        name: 'Distribuidora Exemplo Ltda',
        document: '00.000.000/0001-00',
        phone: '(11) 4000-0000',
      },
    }),
    prisma.supplier.create({ data: { name: 'Atacado Modelo', email: 'contato@atacado.example' } }),
  ]);

  // NCM real de cada tipo de produto (exigido na NF-e/NFC-e) e GTIN-13
  // ficticio com prefixo 789 e digito verificador valido.
  const catalog = [
    ['MER-001', 'Arroz 5kg', mercearia.id, distribuidora.id, 22.5, 32.9, 10, '10063021'],
    ['MER-002', 'Feijão carioca 1kg', mercearia.id, distribuidora.id, 6.2, 9.49, 15, '07133319'],
    ['MER-003', 'Café torrado 500g', mercearia.id, distribuidora.id, 12.9, 19.9, 12, '09012100'],
    ['MER-004', 'Açúcar refinado 1kg', mercearia.id, distribuidora.id, 3.8, 5.79, 15, '17019900'],
    ['MER-005', 'Óleo de soja 900ml', mercearia.id, atacado.id, 5.9, 8.99, 12, '15079011'],
    ['BEB-001', 'Refrigerante 2L', bebidas.id, atacado.id, 5.5, 9.99, 20, '22021000'],
    ['BEB-002', 'Suco integral 1L', bebidas.id, atacado.id, 6.8, 11.9, 8, '20098990'],
    ['BEB-003', 'Água mineral 1,5L', bebidas.id, atacado.id, 1.2, 3.5, 24, '22011000'],
    ['LIM-001', 'Detergente 500ml', limpeza.id, atacado.id, 1.9, 3.49, 20, '34022000'],
    ['LIM-002', 'Sabão em pó 1kg', limpeza.id, atacado.id, 9.5, 15.9, 10, '34022000'],
  ] as const;

  const products = [];
  for (const [sku, name, categoryId, supplierId, costPrice, salePrice, minStock, ncm] of catalog) {
    products.push(
      await prisma.product.create({
        data: {
          sku,
          barcode: demoGtin(products.length + 1),
          name,
          unit: 'UN',
          ncm,
          costPrice,
          salePrice,
          minStock,
          categoryId,
          supplierId,
        },
      }),
    );
  }

  // Compras recebidas: abastecem o estoque e geram contas a pagar.
  for (const supplierId of [distribuidora.id, atacado.id]) {
    const items = products
      .filter((product) => product.supplierId === supplierId)
      .map((product) => ({
        productId: product.id,
        quantity: product.minStock * 4,
        unitCost: Number(product.costPrice),
      }));
    const order = await purchases.create({ supplierId, items }, adminId);
    await purchases.receive(order.id, { installments: 2 }, adminId);
  }
  // Um pedido ainda aguardando entrega.
  await purchases.create(
    {
      supplierId: atacado.id,
      items: [{ productId: products[5].id, quantity: 48, unitCost: 5.3 }],
      expectedAt: new Date(Date.now() + 5 * DAY).toISOString(),
    },
    adminId,
  );

  // Documentos ficticios com digito verificador valido (usados em testes).
  const address = {
    zipCode: '01310100',
    street: 'Avenida Paulista',
    district: 'Bela Vista',
    city: 'São Paulo',
    cityCode: '3550308',
    state: 'SP',
  };
  const customers = [];
  for (const data of [
    {
      name: 'Maria Exemplo',
      phone: '(11) 90000-0001',
      document: '52998224725',
      ...address,
      number: '1000',
    },
    { name: 'João Modelo', phone: '(11) 90000-0002' },
    {
      name: 'Padaria Fictícia',
      phone: '(11) 90000-0003',
      document: '11444777000161',
      ...address,
      number: '2000',
    },
  ]) {
    const customer = await customersService.create(data);
    if (customer) customers.push(customer);
  }

  // Vendas dos ultimos 30 dias.
  const methods: PaymentMethod[] = [
    PaymentMethod.PIX,
    PaymentMethod.PIX,
    PaymentMethod.DINHEIRO,
    PaymentMethod.CARTAO_DEBITO,
    PaymentMethod.CARTAO_CREDITO,
  ];
  for (let daysAgo = 29; daysAgo >= 0; daysAgo--) {
    const salesToday = 1 + Math.floor(random() * 4);
    for (let n = 0; n < salesToday; n++) {
      const lines = new Map<string, number>();
      const itemCount = 1 + Math.floor(random() * 3);
      for (let i = 0; i < itemCount; i++) {
        const product = pick(products);
        lines.set(product.id, (lines.get(product.id) ?? 0) + 1 + Math.floor(random() * 2));
      }
      const onCredit = random() < 0.12;
      const sale = await sales.create(
        {
          items: [...lines].map(([productId, quantity]) => ({ productId, quantity })),
          paymentMethod: onCredit ? PaymentMethod.A_PRAZO : pick(methods),
          customerId: onCredit || random() < 0.3 ? pick(customers).id : undefined,
          installments: onCredit ? 2 : undefined,
        },
        adminId,
      );

      // Joga a venda (e o recebimento a vista) para o dia simulado.
      const when = new Date(Date.now() - daysAgo * DAY - Math.floor(random() * 8) * 3_600_000);
      await prisma.sale.update({ where: { id: sale.id }, data: { createdAt: when } });
      await prisma.stockMovement.updateMany({
        where: { reason: `Venda #${sale.number}` },
        data: { createdAt: when },
      });
      await prisma.financialEntry.updateMany({
        where: { saleId: sale.id, status: 'PAID' },
        data: { paidAt: when, dueDate: when },
      });
    }
  }

  // Uma venda com NF-e (cliente com CNPJ e endereco) para ver o DANFE A4.
  await sales.create(
    {
      items: [
        { productId: products[0].id, quantity: 2 },
        { productId: products[2].id, quantity: 3 },
      ],
      paymentMethod: PaymentMethod.BOLETO,
      customerId: customers[2].id,
      installments: 1,
      fiscalModel: FiscalModel.NFE,
    },
    adminId,
  );

  // Despesas fixas do mes.
  const monthDay = (day: number) => {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), day, 12)).toISOString();
  };
  await financial.create(
    {
      type: 'PAYABLE',
      description: 'Aluguel da loja',
      category: 'Aluguel',
      amount: 2500,
      dueDate: monthDay(5),
      paid: true,
      paymentMethod: PaymentMethod.PIX,
    },
    adminId,
  );
  await financial.create(
    {
      type: 'PAYABLE',
      description: 'Energia elétrica',
      category: 'Energia',
      amount: 380.4,
      dueDate: monthDay(10),
    },
    adminId,
  );
  await financial.create(
    {
      type: 'PAYABLE',
      description: 'Internet',
      category: 'Internet e telefone',
      amount: 129.9,
      dueDate: monthDay(28),
    },
    adminId,
  );
}

// GTIN-13 ficticio: 789 + 9 digitos + digito verificador (modulo 10).
function demoGtin(n: number): string {
  const base = `789${String(n).padStart(9, '0')}`;
  const sum = [...base].reduce((acc, digit, i) => acc + Number(digit) * (i % 2 === 0 ? 1 : 3), 0);
  return base + String((10 - (sum % 10)) % 10);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
