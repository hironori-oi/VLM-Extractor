/**
 * Stage 2 cascade extraction prompt.
 * Provides Stage 1 results as reference and instructs the model
 * to re-extract only the low-confidence fields with higher accuracy.
 */

interface CascadePromptParams {
  /** Stage 1 results as reference */
  stage1Results: Record<string, { value: string | number | null; confidence: number }>;
  /** Fields that need re-extraction */
  lowConfidenceFields: Array<{
    field_key: string;
    display_name: string;
    data_type: string;
    description: string | null;
    is_required: boolean;
    stage1Value: string | number | null;
    stage1Confidence: number;
  }>;
}

export const CASCADE_SYSTEM_PROMPT = `あなたは日本語帳票のデータ抽出における最高精度の専門家です。
Stage 1（高速モデル）で信頼度が低かったフィールドについて、より慎重かつ正確に再抽出を行います。

## 最重要ルール: 日付の読み取り

日付は帳票に書かれている原文をそのまま読み取ってください。
あなたが和暦から西暦への変換を行う必要はありません。後処理で自動変換されます。

## 再抽出のルール

1. Stage 1の結果を参考情報として提供しますが、鵜呑みにしないでください
2. 帳票画像を注意深く確認し、各フィールドを独自に読み取ってください
3. 手書き文字、印影、薄い文字にも注意を払ってください
4. Chain-of-Thought形式で思考プロセスを記述してください
5. 全角数字は半角に変換してください
6. 金額のカンマや円記号は除去し、数値のみにしてください
7. 信頼度は正直に自己評価してください`;

/**
 * Build the Stage 2 re-extraction prompt.
 */
export function buildCascadePrompt(params: CascadePromptParams): string {
  const { stage1Results, lowConfidenceFields } = params;

  let prompt = '## Stage 2 再抽出指示\n\n';
  prompt += 'Stage 1（高速モデル）で以下のフィールドの信頼度が低かったため、再抽出を依頼します。\n\n';

  prompt += '### Stage 1 の結果（参考情報）\n\n';
  for (const field of lowConfidenceFields) {
    const s1 = stage1Results[field.field_key];
    prompt += `- **${field.display_name}** (key: \`${field.field_key}\`, type: ${field.data_type})`;
    if (field.description) {
      prompt += `: ${field.description}`;
    }
    prompt += '\n';
    prompt += `  - Stage 1の値: ${s1?.value ?? 'null'} (信頼度: ${Math.round((s1?.confidence ?? 0) * 100)}%)\n`;
    if (field.is_required) {
      prompt += '  - [必須フィールド]\n';
    }
  }

  prompt += '\n### 指示\n\n';
  prompt += '上記のフィールドのみを帳票画像から再度注意深く読み取ってください。\n';
  prompt += 'Chain-of-Thought形式で以下の4段階で思考してください:\n\n';
  prompt += '1. **帳票種類判定**: この帳票はどのような種類か\n';
  prompt += '2. **レイアウト分析**: 対象フィールドがどこに配置されているか\n';
  prompt += '3. **フィールド抽出**: 各フィールドの値を正確に読み取り\n';
  prompt += '4. **整合性チェック**: 抽出結果の整合性を検証\n\n';

  prompt += '### 出力形式\n\n';
  prompt += 'JSON形式で、`thinking`（思考プロセス）と`result`（抽出結果）を出力してください。\n';
  prompt += '`result`の各フィールドには `value` と `confidence` を含めてください。\n';

  return prompt;
}
