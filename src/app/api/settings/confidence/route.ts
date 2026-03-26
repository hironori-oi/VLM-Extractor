import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { errors } from '@/lib/api/error-handler';
import { confidenceThresholdSchema } from '@/lib/validators/confidence';
import { DEFAULT_CONFIDENCE_THRESHOLDS } from '@/types/cascade';

export const dynamic = 'force-dynamic';

/**
 * GET /api/settings/confidence
 * Fetch the user's confidence threshold settings.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    // Look for an existing confidence threshold setting in prompt_templates
    // (stored as template_type = 'confidence_thresholds')
    const { data: existing } = await supabase
      .from('prompt_templates')
      .select('content')
      .eq('user_id', user.id)
      .eq('template_type', 'cot')
      .eq('name', 'confidence_thresholds')
      .single();

    if (existing?.content) {
      try {
        const parsed = JSON.parse(existing.content);
        return NextResponse.json({ data: parsed });
      } catch {
        // If parse fails, return defaults
      }
    }

    return NextResponse.json({ data: DEFAULT_CONFIDENCE_THRESHOLDS });
  } catch (error) {
    return errors.internal(
      'Failed to fetch confidence settings',
      error instanceof Error ? error.message : undefined
    );
  }
}

/**
 * PUT /api/settings/confidence
 * Update the user's confidence threshold settings.
 */
export async function PUT(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return errors.unauthorized();

    const body = await request.json();
    const parsed = confidenceThresholdSchema.safeParse(body);
    if (!parsed.success) {
      return errors.validationError('Invalid threshold values', parsed.error.flatten());
    }

    const thresholds = parsed.data;
    const content = JSON.stringify(thresholds);

    // Upsert: check if setting already exists
    const { data: existing } = await supabase
      .from('prompt_templates')
      .select('id')
      .eq('user_id', user.id)
      .eq('template_type', 'cot')
      .eq('name', 'confidence_thresholds')
      .single();

    if (existing) {
      const { error } = await supabase
        .from('prompt_templates')
        .update({
          content,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id);

      if (error) {
        return errors.internal('Failed to update confidence settings', error.message);
      }
    } else {
      const { error } = await supabase
        .from('prompt_templates')
        .insert({
          name: 'confidence_thresholds',
          template_type: 'cot',
          content,
          is_default: false,
          user_id: user.id,
        });

      if (error) {
        return errors.internal('Failed to save confidence settings', error.message);
      }
    }

    return NextResponse.json({ data: thresholds });
  } catch (error) {
    return errors.internal(
      'Failed to save confidence settings',
      error instanceof Error ? error.message : undefined
    );
  }
}
