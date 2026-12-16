import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

let supabaseInstance: SupabaseClient | null = null;

export const isSupabaseConfigured = (): boolean => {
  return Boolean(
    supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('placeholder')
  );
};

export const getSupabase = (): SupabaseClient | null => {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!supabaseInstance) {
    supabaseInstance = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return supabaseInstance;
};

// Check if tables are already created in Supabase
export async function checkSupabaseTables(): Promise<{ connected: boolean; tablesCreated: boolean; error?: string }> {
  const sb = getSupabase();
  if (!sb) {
    return { connected: false, tablesCreated: false, error: 'No hay credenciales configuradas' };
  }

  try {
    const { data, error } = await sb.from('communities').select('id').limit(1);
    if (error) {
      if (error.code === 'PGRST205' || error.message?.includes('Could not find the table')) {
        return { connected: true, tablesCreated: false, error: 'Falta ejecutar el script SQL en Supabase' };
      }
      if (error.code === '401' || error.message?.includes('JWT') || error.message?.includes('unauthorized') || error.message?.includes('Invalid API key')) {
        return { connected: false, tablesCreated: false, error: 'Clave pública anon de Supabase requerida' };
      }
      return { connected: true, tablesCreated: false, error: error.message };
    }
    return { connected: true, tablesCreated: true };
  } catch (err: any) {
    return { connected: false, tablesCreated: false, error: err?.message || 'Error de conexión' };
  }
}

// -------------------------------------------------------------
// CRUD: Communities
// -------------------------------------------------------------
export async function fetchCommunitiesFromDB() {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb.from('communities').select('*');
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export async function saveCommunityToDB(comm: any) {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb.from('communities').upsert({
      id: comm.id,
      name: comm.name,
      slogan: comm.slogan,
      year: comm.year,
      total_budget_goal: comm.totalBudgetGoal,
      currency: comm.currency,
      invite_code: comm.inviteCode,
    }).select().single();
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

// -------------------------------------------------------------
// CRUD: Activities
// -------------------------------------------------------------
export async function fetchActivitiesFromDB(communityId: string) {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from('activities')
      .select('*, itineraries(*), itinerary_tasks(*), potluck_dishes(*)')
      .eq('community_id', communityId);
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export async function createActivityInDB(activity: any) {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb.from('activities').insert({
      id: activity.id,
      community_id: activity.communityId,
      title: activity.title,
      type: activity.type,
      description: activity.description,
      date: activity.date,
      time: activity.time,
      location: activity.location,
      estimated_budget: activity.estimatedBudget,
      status: activity.status || 'upcoming',
      novena_day: activity.novenaDay || null,
    }).select().single();
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export const syncActivityToSupabase = createActivityInDB;
export const syncExpenseToSupabase = createExpenseInDB;
export const syncReceiptToSupabase = createReceiptInDB;

export async function deleteActivityFromDB(activityId: string) {
  const sb = getSupabase();
  if (!sb) return false;
  try {
    const { error } = await sb.from('activities').delete().eq('id', activityId);
    return !error;
  } catch {
    return false;
  }
}

// -------------------------------------------------------------
// CRUD: Expenses
// -------------------------------------------------------------
export async function fetchExpensesFromDB(communityId: string) {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from('expenses')
      .select('*')
      .eq('community_id', communityId);
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export async function createExpenseInDB(expense: any) {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb.from('expenses').insert({
      id: expense.id,
      community_id: expense.communityId || 'comm-navidad-2026',
      activity_id: expense.activityId || null,
      concept: expense.concept,
      category: expense.category,
      amount: expense.amount,
      paid_by_user_id: isValidUUID(expense.paidByUserId) ? expense.paidByUserId : null,
      date: expense.date,
      status: expense.status || 'approved',
    }).select().single();
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export async function deleteExpenseFromDB(expenseId: string) {
  const sb = getSupabase();
  if (!sb) return false;
  try {
    const { error } = await sb.from('expenses').delete().eq('id', expenseId);
    return !error;
  } catch {
    return false;
  }
}

// -------------------------------------------------------------
// CRUD: Payment Receipts & Contributions
// -------------------------------------------------------------
export async function fetchReceiptsFromDB(communityId: string) {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from('payment_receipts')
      .select('*')
      .eq('community_id', communityId);
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export async function createReceiptInDB(receipt: any) {
  const sb = getSupabase();
  if (!sb || !isValidUUID(receipt.userId)) return null;
  try {
    const { data, error } = await sb.from('payment_receipts').insert({
      id: receipt.id,
      community_id: receipt.communityId || 'comm-navidad-2026',
      user_id: receipt.userId,
      amount: receipt.amount,
      method: receipt.method,
      date: receipt.date,
      time: receipt.time || '12:00',
      notes: receipt.notes,
      receipt_image_url: receipt.receiptImage || null,
      status: receipt.status || 'approved',
      verified_by: receipt.verifiedBy || null,
    }).select().single();
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export async function deleteReceiptFromDB(receiptId: string) {
  const sb = getSupabase();
  if (!sb) return false;
  try {
    const { error } = await sb.from('payment_receipts').delete().eq('id', receiptId);
    return !error;
  } catch {
    return false;
  }
}

// -------------------------------------------------------------
// CRUD: Polls
// -------------------------------------------------------------
export async function fetchPollsFromDB(communityId: string) {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from('polls')
      .select('*, poll_options(*), poll_votes(*)')
      .eq('community_id', communityId);
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export async function createPollInDB(poll: any) {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data: pollData, error: pollError } = await sb.from('polls').insert({
      id: poll.id,
      community_id: poll.communityId,
      question: poll.question,
      description: poll.description,
      allow_multiple: poll.allowMultiple || false,
      closes_at: poll.closesAt || null,
      created_by: poll.createdBy,
    }).select().single();

    if (pollError) return null;

    if (poll.options && poll.options.length > 0) {
      const optionsToInsert = poll.options.map((opt: any) => ({
        id: opt.id,
        poll_id: poll.id,
        text: opt.text,
      }));
      await sb.from('poll_options').insert(optionsToInsert);
    }

    return pollData;
  } catch {
    return null;
  }
}

export async function deletePollFromDB(pollId: string) {
  const sb = getSupabase();
  if (!sb) return false;
  try {
    const { error } = await sb.from('polls').delete().eq('id', pollId);
    return !error;
  } catch {
    return false;
  }
}

export async function votePollInDB(pollId: string, optionId: string, userId: string, remove: boolean) {
  const sb = getSupabase();
  if (!sb || !isValidUUID(userId)) return false;
  try {
    if (remove) {
      await sb.from('poll_votes').delete().eq('poll_id', pollId).eq('option_id', optionId).eq('user_id', userId);
    } else {
      await sb.from('poll_votes').upsert({
        poll_id: pollId,
        option_id: optionId,
        user_id: userId,
      }, { onConflict: 'option_id,user_id' });
    }
    return true;
  } catch {
    return false;
  }
}

// -------------------------------------------------------------
// HELPERS
// -------------------------------------------------------------
export function isValidUUID(str?: string | null): boolean {
  if (!str) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
}

// -------------------------------------------------------------
// CRUD: Profiles (Members)
// -------------------------------------------------------------
export async function fetchProfilesFromDB() {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: true });
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export async function upsertProfileToDB(profile: {
  userId?: string;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  role?: string;
  familyGroup?: string;
}) {
  const sb = getSupabase();
  if (!sb || !profile.email) return null;
  try {
    const payload: Record<string, any> = {
      name: profile.name,
      email: profile.email.toLowerCase(),
      role: profile.role || 'member',
      family_group: profile.familyGroup || 'Familia',
    };
    if (profile.phone !== undefined) payload.phone = profile.phone;
    if (profile.avatar !== undefined) payload.avatar = profile.avatar;
    if (isValidUUID(profile.userId)) payload.user_id = profile.userId;

    const { data, error } = await sb
      .from('profiles')
      .upsert(payload, { onConflict: 'email' })
      .select()
      .single();
    if (error) {
      // Fallback if role check constraint rejects 'treasurer' or 'guest'
      if (error.message?.includes('profiles_role_check')) {
        payload.role = 'member';
        const retry = await sb
          .from('profiles')
          .upsert(payload, { onConflict: 'email' })
          .select()
          .single();
        return retry.data || null;
      }
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export async function updateProfileRoleInDB(userId: string, email: string | undefined, role: string) {
  const sb = getSupabase();
  if (!sb) return false;
  try {
    const query = isValidUUID(userId)
      ? sb.from('profiles').update({ role }).eq('id', userId)
      : email
      ? sb.from('profiles').update({ role }).eq('email', email.toLowerCase())
      : null;
    if (!query) return false;
    const { error } = await query;
    return !error;
  } catch {
    return false;
  }
}

// -------------------------------------------------------------
// CRUD: Contributions & Receipts Status
// -------------------------------------------------------------
export async function fetchContributionsFromDB(communityId: string) {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from('contributions')
      .select('*')
      .eq('community_id', communityId);
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export async function upsertContributionInDB(communityId: string, contrib: {
  userId: string;
  targetAmount: number;
  paidAmount: number;
  status: string;
}) {
  const sb = getSupabase();
  if (!sb || !isValidUUID(contrib.userId)) return null;
  try {
    const { data, error } = await sb
      .from('contributions')
      .upsert({
        community_id: communityId,
        user_id: contrib.userId,
        target_amount: contrib.targetAmount,
        paid_amount: contrib.paidAmount,
        status: contrib.status,
      }, { onConflict: 'community_id,user_id' })
      .select()
      .single();
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export async function updateReceiptStatusInDB(receiptId: string, status: string, verifiedBy?: string) {
  const sb = getSupabase();
  if (!sb) return false;
  try {
    const { error } = await sb
      .from('payment_receipts')
      .update({ status, verified_by: verifiedBy || null })
      .eq('id', receiptId);
    return !error;
  } catch {
    return false;
  }
}

// -------------------------------------------------------------
// CRUD: Secret Santa (Session, Assignments, Wishlists)
// -------------------------------------------------------------
export async function fetchSecretSantaFromDB(communityId: string) {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data: sessionData, error: sessionErr } = await sb
      .from('secret_santa')
      .select('*')
      .eq('community_id', communityId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sessionErr) return null;

    let assignments: any[] = [];
    if (sessionData?.id) {
      const { data: assData } = await sb
        .from('secret_assignments')
        .select('*')
        .eq('session_id', sessionData.id);
      assignments = assData || [];
    }

    const { data: wishlistsData } = await sb.from('wishlists').select('*');

    return {
      session: sessionData || null,
      assignments,
      wishlists: wishlistsData || [],
    };
  } catch {
    return null;
  }
}

export async function saveSecretSantaSessionInDB(session: {
  id: string;
  communityId: string;
  title: string;
  budgetMin: number;
  budgetMax: number;
  currency: string;
  drawDate?: string;
  deliveryDate?: string;
  status: string;
}) {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from('secret_santa')
      .upsert({
        id: session.id,
        community_id: session.communityId,
        title: session.title,
        budget_min: session.budgetMin,
        budget_max: session.budgetMax,
        currency: session.currency || 'COP',
        draw_date: session.drawDate || null,
        delivery_date: session.deliveryDate || null,
        status: session.status,
      })
      .select()
      .single();
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export async function saveSecretAssignmentsInDB(sessionId: string, assignments: {
  giverId: string;
  receiverId: string;
  giftPurchased?: boolean;
  delivered?: boolean;
}[]) {
  const sb = getSupabase();
  if (!sb) return false;
  try {
    await sb.from('secret_assignments').delete().eq('session_id', sessionId);
    const validRows = assignments
      .filter(a => isValidUUID(a.giverId) && isValidUUID(a.receiverId))
      .map(a => ({
        session_id: sessionId,
        giver_id: a.giverId,
        receiver_id: a.receiverId,
        gift_purchased: !!a.giftPurchased,
        delivered: !!a.delivered,
      }));
    if (validRows.length === 0) return true;
    const { error } = await sb.from('secret_assignments').insert(validRows);
    return !error;
  } catch {
    return false;
  }
}

export async function clearSecretAssignmentsInDB(sessionId: string) {
  const sb = getSupabase();
  if (!sb) return false;
  try {
    const { error } = await sb.from('secret_assignments').delete().eq('session_id', sessionId);
    return !error;
  } catch {
    return false;
  }
}

export async function toggleGiftPurchasedInDB(sessionId: string, giverId: string, giftPurchased: boolean) {
  const sb = getSupabase();
  if (!sb || !isValidUUID(giverId)) return false;
  try {
    const { error } = await sb
      .from('secret_assignments')
      .update({ gift_purchased: giftPurchased })
      .eq('session_id', sessionId)
      .eq('giver_id', giverId);
    return !error;
  } catch {
    return false;
  }
}

export async function upsertWishlistInDB(wishlist: {
  userId: string;
  suggestions: string[];
  sizes?: string;
  favoriteColors?: string[];
  dislikes?: string;
  hints?: string;
}) {
  const sb = getSupabase();
  if (!sb || !isValidUUID(wishlist.userId)) return null;
  try {
    const { data, error } = await sb
      .from('wishlists')
      .upsert({
        user_id: wishlist.userId,
        suggestions: wishlist.suggestions || [],
        sizes: wishlist.sizes || null,
        favorite_colors: wishlist.favoriteColors || [],
        dislikes: wishlist.dislikes || null,
        hints: wishlist.hints || null,
      }, { onConflict: 'user_id' })
      .select()
      .single();
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

// -------------------------------------------------------------
// CRUD: Memories
// -------------------------------------------------------------
export async function fetchMemoriesFromDB(communityId: string) {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from('memories')
      .select('*')
      .eq('community_id', communityId)
      .order('created_at', { ascending: false });
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export async function createMemoryInDB(memory: {
  id: string;
  communityId: string;
  title: string;
  activityName?: string;
  authorName: string;
  authorAvatar?: string;
  imageUrl: string;
  date: string;
  likes: number;
  caption?: string;
}) {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from('memories')
      .insert({
        id: memory.id,
        community_id: memory.communityId,
        title: memory.title,
        activity_name: memory.activityName || null,
        author_name: memory.authorName,
        author_avatar: memory.authorAvatar || null,
        image_url: memory.imageUrl,
        date: memory.date,
        likes: memory.likes || 0,
        caption: memory.caption || null,
      })
      .select()
      .single();
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export async function updateMemoryLikesInDB(memoryId: string, likes: number) {
  const sb = getSupabase();
  if (!sb) return false;
  try {
    const { error } = await sb.from('memories').update({ likes }).eq('id', memoryId);
    return !error;
  } catch {
    return false;
  }
}
