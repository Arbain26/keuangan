import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Prevent crash if keys are missing or malformed
let client = null
if (supabaseUrl && supabaseKey) {
    try {
        client = createClient(supabaseUrl, supabaseKey)
    } catch (err) {
        console.error('Failed to initialize Supabase client:', err)
    }
}

export const supabase = client
