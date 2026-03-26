/**
 * Chain-of-Thought (CoT) prompt for Stage 2 extraction.
 * Defines a 4-step thinking process for high-accuracy extraction.
 */

/**
 * CoT output schema description for structured output.
 * The model outputs both the thinking process and the final result.
 */
export const COT_OUTPUT_DESCRIPTION = `Output a JSON object with two fields:
1. "thinking": A string containing your step-by-step reasoning in Japanese, following the 4 stages:
   [帳票種類判定] What type of document this is
   [レイアウト分析] Where the target fields are located
   [フィールド抽出] Careful reading of each field value
   [整合性チェック] Cross-checking the extracted values for consistency
2. "result": An object where each key is a field_key, and the value is { "value": extracted_value, "confidence": 0.0-1.0 }`;

/**
 * Build the CoT-specific portion of the prompt that instructs
 * the model on how to think step by step.
 */
export function buildCoTInstructions(fieldDescriptions: string): string {
  return `以下の4段階の思考プロセスに従って、帳票からデータを抽出してください。

## 思考プロセス（thinkingフィールドに記述）

### ステップ1: 帳票種類判定
- この帳票は何の書類か（請求書、納品書、見積書、領収書、発注書等）
- 発行元と宛先の特定
- 帳票のフォーマットの特徴

### ステップ2: レイアウト分析
- ヘッダー領域（会社名、日付、番号等）の位置
- 明細テーブルの構造（列数、行数）
- フッター領域（合計、備考等）の位置

### ステップ3: フィールド抽出
${fieldDescriptions}
- 各フィールドについて、帳票上のどの位置から読み取ったかを明記
- 不明瞭な文字は候補を挙げて最も可能性の高いものを選択

### ステップ4: 整合性チェック
- 金額の合計が明細の合算と一致するか
- 日付が論理的に妥当か（発行日 <= 支払期限等）
- 必須フィールドがすべて埋まっているか

## 出力

thinkingフィールドに上記の思考プロセスを日本語で記述し、
resultフィールドに抽出結果をJSON形式で出力してください。`;
}
