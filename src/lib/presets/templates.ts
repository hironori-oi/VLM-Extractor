import type { DataType, GroupType, DocumentType } from "@/types";

// ============================================================
// Preset Template Definitions (G-01 ~ G-06)
// ============================================================

export interface PresetField {
  field_key: string;
  display_name: string;
  data_type: DataType;
  group_type: GroupType;
  is_required: boolean;
  description: string;
  sort_order: number;
}

export interface PresetTemplate {
  id: string;
  document_type: DocumentType;
  name: string;
  description: string;
  icon: string; // lucide-react icon name
  fields: PresetField[];
}

// --- G-01: Invoice (請求書) ---

const invoiceFields: PresetField[] = [
  {
    field_key: "issuer_name",
    display_name: "発行元",
    data_type: "text",
    group_type: "header",
    is_required: true,
    description: "請求書の発行元企業名",
    sort_order: 0,
  },
  {
    field_key: "recipient_name",
    display_name: "発行先",
    data_type: "text",
    group_type: "header",
    is_required: true,
    description: "請求先企業名",
    sort_order: 1,
  },
  {
    field_key: "invoice_date",
    display_name: "請求日",
    data_type: "date",
    group_type: "header",
    is_required: true,
    description: "請求日。和暦の場合は西暦に変換",
    sort_order: 2,
  },
  {
    field_key: "invoice_number",
    display_name: "請求番号",
    data_type: "text",
    group_type: "header",
    is_required: true,
    description: "請求書番号",
    sort_order: 3,
  },
  {
    field_key: "item_name",
    display_name: "品名",
    data_type: "text",
    group_type: "table",
    is_required: true,
    description: "明細の品名・品目",
    sort_order: 4,
  },
  {
    field_key: "quantity",
    display_name: "数量",
    data_type: "number",
    group_type: "table",
    is_required: true,
    description: "数量",
    sort_order: 5,
  },
  {
    field_key: "unit_price",
    display_name: "単価",
    data_type: "amount",
    group_type: "table",
    is_required: true,
    description: "単価（税抜）",
    sort_order: 6,
  },
  {
    field_key: "line_amount",
    display_name: "金額",
    data_type: "amount",
    group_type: "table",
    is_required: true,
    description: "明細行の金額（数量 x 単価）",
    sort_order: 7,
  },
  {
    field_key: "subtotal",
    display_name: "合計金額",
    data_type: "amount",
    group_type: "header",
    is_required: true,
    description: "税抜合計金額",
    sort_order: 8,
  },
  {
    field_key: "tax_amount",
    display_name: "消費税",
    data_type: "amount",
    group_type: "header",
    is_required: false,
    description: "消費税額",
    sort_order: 9,
  },
  {
    field_key: "bank_info",
    display_name: "振込先",
    data_type: "text",
    group_type: "header",
    is_required: false,
    description: "振込先銀行・口座情報",
    sort_order: 10,
  },
];

// --- G-02: Delivery Note (納品書) ---

const deliveryNoteFields: PresetField[] = [
  {
    field_key: "recipient_name",
    display_name: "納品先",
    data_type: "text",
    group_type: "header",
    is_required: true,
    description: "納品先企業名",
    sort_order: 0,
  },
  {
    field_key: "delivery_date",
    display_name: "納品日",
    data_type: "date",
    group_type: "header",
    is_required: true,
    description: "納品日。和暦の場合は西暦に変換",
    sort_order: 1,
  },
  {
    field_key: "delivery_number",
    display_name: "納品書番号",
    data_type: "text",
    group_type: "header",
    is_required: true,
    description: "納品書番号",
    sort_order: 2,
  },
  {
    field_key: "item_name",
    display_name: "品名",
    data_type: "text",
    group_type: "table",
    is_required: true,
    description: "明細の品名・品目",
    sort_order: 3,
  },
  {
    field_key: "quantity",
    display_name: "数量",
    data_type: "number",
    group_type: "table",
    is_required: true,
    description: "数量",
    sort_order: 4,
  },
  {
    field_key: "remarks",
    display_name: "備考",
    data_type: "text",
    group_type: "header",
    is_required: false,
    description: "備考欄",
    sort_order: 5,
  },
];

// --- G-03: Quotation (見積書) ---

const quotationFields: PresetField[] = [
  {
    field_key: "recipient_name",
    display_name: "見積先",
    data_type: "text",
    group_type: "header",
    is_required: true,
    description: "見積先企業名",
    sort_order: 0,
  },
  {
    field_key: "quotation_date",
    display_name: "見積日",
    data_type: "date",
    group_type: "header",
    is_required: true,
    description: "見積日。和暦の場合は西暦に変換",
    sort_order: 1,
  },
  {
    field_key: "valid_until",
    display_name: "有効期限",
    data_type: "date",
    group_type: "header",
    is_required: false,
    description: "見積の有効期限",
    sort_order: 2,
  },
  {
    field_key: "item_name",
    display_name: "品名",
    data_type: "text",
    group_type: "table",
    is_required: true,
    description: "明細の品名・品目",
    sort_order: 3,
  },
  {
    field_key: "quantity",
    display_name: "数量",
    data_type: "number",
    group_type: "table",
    is_required: true,
    description: "数量",
    sort_order: 4,
  },
  {
    field_key: "unit_price",
    display_name: "単価",
    data_type: "amount",
    group_type: "table",
    is_required: true,
    description: "単価",
    sort_order: 5,
  },
  {
    field_key: "line_amount",
    display_name: "金額",
    data_type: "amount",
    group_type: "table",
    is_required: true,
    description: "明細行の金額",
    sort_order: 6,
  },
  {
    field_key: "subtotal",
    display_name: "合計金額",
    data_type: "amount",
    group_type: "header",
    is_required: true,
    description: "合計金額",
    sort_order: 7,
  },
  {
    field_key: "remarks",
    display_name: "備考",
    data_type: "text",
    group_type: "header",
    is_required: false,
    description: "備考・条件等",
    sort_order: 8,
  },
];

// --- G-04: Purchase Order (注文書) ---

const purchaseOrderFields: PresetField[] = [
  {
    field_key: "supplier_name",
    display_name: "発注先",
    data_type: "text",
    group_type: "header",
    is_required: true,
    description: "発注先企業名",
    sort_order: 0,
  },
  {
    field_key: "order_date",
    display_name: "発注日",
    data_type: "date",
    group_type: "header",
    is_required: true,
    description: "発注日。和暦の場合は西暦に変換",
    sort_order: 1,
  },
  {
    field_key: "order_number",
    display_name: "注文番号",
    data_type: "text",
    group_type: "header",
    is_required: true,
    description: "注文番号",
    sort_order: 2,
  },
  {
    field_key: "item_name",
    display_name: "品名",
    data_type: "text",
    group_type: "table",
    is_required: true,
    description: "明細の品名・品目",
    sort_order: 3,
  },
  {
    field_key: "item_code",
    display_name: "品番",
    data_type: "text",
    group_type: "table",
    is_required: false,
    description: "品番・製品コード",
    sort_order: 4,
  },
  {
    field_key: "quantity",
    display_name: "数量",
    data_type: "number",
    group_type: "table",
    is_required: true,
    description: "数量",
    sort_order: 5,
  },
  {
    field_key: "unit_price",
    display_name: "単価",
    data_type: "amount",
    group_type: "table",
    is_required: true,
    description: "単価",
    sort_order: 6,
  },
  {
    field_key: "line_amount",
    display_name: "金額",
    data_type: "amount",
    group_type: "table",
    is_required: true,
    description: "明細行の金額",
    sort_order: 7,
  },
  {
    field_key: "delivery_deadline",
    display_name: "納期",
    data_type: "date",
    group_type: "header",
    is_required: false,
    description: "希望納期",
    sort_order: 8,
  },
];

// --- G-05: Receipt (領収書) ---

const receiptFields: PresetField[] = [
  {
    field_key: "issuer_name",
    display_name: "発行元",
    data_type: "text",
    group_type: "header",
    is_required: true,
    description: "領収書の発行元",
    sort_order: 0,
  },
  {
    field_key: "recipient_name",
    display_name: "宛名",
    data_type: "text",
    group_type: "header",
    is_required: true,
    description: "領収書の宛名",
    sort_order: 1,
  },
  {
    field_key: "amount",
    display_name: "金額",
    data_type: "amount",
    group_type: "header",
    is_required: true,
    description: "領収金額",
    sort_order: 2,
  },
  {
    field_key: "receipt_date",
    display_name: "日付",
    data_type: "date",
    group_type: "header",
    is_required: true,
    description: "領収日。和暦の場合は西暦に変換",
    sort_order: 3,
  },
  {
    field_key: "description",
    display_name: "但し書き",
    data_type: "text",
    group_type: "header",
    is_required: false,
    description: "但し書き（用途・内容）",
    sort_order: 4,
  },
];

// ============================================================
// All Preset Templates
// ============================================================

export const PRESET_TEMPLATES: PresetTemplate[] = [
  {
    id: "invoice",
    document_type: "invoice",
    name: "請求書",
    description:
      "発行元、発行先、請求日、請求番号、明細（品名/数量/単価/金額）、合計金額、消費税、振込先を抽出",
    icon: "FileText",
    fields: invoiceFields,
  },
  {
    id: "delivery_note",
    document_type: "delivery_note",
    name: "納品書",
    description: "納品先、納品日、納品書番号、明細（品名/数量）、備考を抽出",
    icon: "Truck",
    fields: deliveryNoteFields,
  },
  {
    id: "quotation",
    document_type: "quotation",
    name: "見積書",
    description:
      "見積先、見積日、有効期限、明細（品名/数量/単価/金額）、合計金額、備考を抽出",
    icon: "Calculator",
    fields: quotationFields,
  },
  {
    id: "purchase_order",
    document_type: "purchase_order",
    name: "注文書",
    description:
      "発注先、発注日、注文番号、明細（品名/品番/数量/単価/金額）、納期を抽出",
    icon: "ShoppingCart",
    fields: purchaseOrderFields,
  },
  {
    id: "receipt",
    document_type: "receipt",
    name: "領収書",
    description: "発行元、宛名、金額、日付、但し書きを抽出",
    icon: "Receipt",
    fields: receiptFields,
  },
];

/**
 * Get a preset template by ID
 */
export function getPresetTemplate(
  presetId: string
): PresetTemplate | undefined {
  return PRESET_TEMPLATES.find((p) => p.id === presetId);
}

/**
 * Get all available preset templates (for API response)
 */
export function getAllPresetTemplates(): PresetTemplate[] {
  return PRESET_TEMPLATES;
}
