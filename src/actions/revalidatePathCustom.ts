'use server';

import { revalidatePath } from 'next/cache';
import { requireAdminSession } from '@/lib/auth';

export async function revalidatePathCustom(path: string) {
  await requireAdminSession();
  revalidatePath(path);
}
