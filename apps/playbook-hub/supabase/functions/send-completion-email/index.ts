import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1'
import { Resend } from 'https://esm.sh/resend@4.0.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface CompletionPayload {
  type: 'INSERT' | 'UPDATE'
  table: string
  record: {
    id: string
    title: string
    output_link: string | null
    status: string
    founder_id: string
    updated_at: string
  }
  old_record: {
    status: string
  } | null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const resendApiKey = Deno.env.get('RESEND_API_KEY')
    if (!resendApiKey) {
      console.error('RESEND_API_KEY not configured')
      return new Response(JSON.stringify({ error: 'Email service not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (!supabaseUrl || !serviceRoleKey) {
      console.error('Missing Supabase environment variables')
      return new Response(JSON.stringify({ error: 'Server configuration error' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const payload: CompletionPayload = await req.json()
    console.log('Received payload:', JSON.stringify(payload, null, 2))

    // Check if status changed to 'completed'
    const isCompletion = payload.record?.status === 'completed' && 
      (payload.old_record?.status !== 'completed' || payload.type === 'INSERT')

    if (!isCompletion) {
      console.log('Not a completion event, skipping email')
      return new Response(JSON.stringify({ message: 'Not a completion event' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // Fetch founder's profile
    const { data: founder, error: founderError } = await supabaseAdmin
      .from('profiles')
      .select('email, full_name')
      .eq('id', payload.record.founder_id)
      .maybeSingle()

    if (founderError || !founder) {
      console.error('Error fetching founder:', founderError?.message || 'Founder not found')
      return new Response(JSON.stringify({ error: 'Founder not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    console.log('Sending completion email to:', founder.email)

    const resend = new Resend(resendApiKey)

    const projectTitle = payload.record.title
    const outputLink = payload.record.output_link
    const founderName = founder.full_name || founder.email.split('@')[0]

    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
        <table role="presentation" style="width: 100%; border-collapse: collapse;">
          <tr>
            <td align="center" style="padding: 40px 20px;">
              <table role="presentation" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                <!-- Header -->
                <tr>
                  <td style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 32px 40px; text-align: center;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">
                      🎉 Project Completed!
                    </h1>
                  </td>
                </tr>
                
                <!-- Content -->
                <tr>
                  <td style="padding: 40px;">
                    <p style="margin: 0 0 20px; color: #18181b; font-size: 16px; line-height: 1.6;">
                      Hi ${founderName},
                    </p>
                    <p style="margin: 0 0 20px; color: #3f3f46; font-size: 15px; line-height: 1.6;">
                      Great news! Your project <strong>"${projectTitle}"</strong> has been completed by the team.
                    </p>
                    
                    ${outputLink ? `
                    <table role="presentation" style="width: 100%; border-collapse: collapse; margin: 32px 0;">
                      <tr>
                        <td align="center">
                          <a href="${outputLink}" target="_blank" style="display: inline-block; padding: 14px 32px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: #ffffff; text-decoration: none; font-weight: 600; font-size: 15px; border-radius: 8px; box-shadow: 0 2px 4px rgba(16, 185, 129, 0.3);">
                            View Your Deliverable →
                          </a>
                        </td>
                      </tr>
                    </table>
                    ` : `
                    <p style="margin: 20px 0; padding: 16px; background-color: #fef3c7; border-radius: 8px; color: #92400e; font-size: 14px;">
                      Note: No deliverable link was attached. Please log in to view the details.
                    </p>
                    `}
                    
                    <p style="margin: 20px 0 0; color: #3f3f46; font-size: 15px; line-height: 1.6;">
                      Log in to your dashboard to review the work and provide feedback.
                    </p>
                    
                    <table role="presentation" style="width: 100%; border-collapse: collapse; margin: 24px 0;">
                      <tr>
                        <td align="center">
                          <a href="https://your-app.example.com" target="_blank" style="display: inline-block; padding: 12px 24px; background-color: #18181b; color: #ffffff; text-decoration: none; font-weight: 500; font-size: 14px; border-radius: 6px;">
                            Go to Dashboard
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                
                <!-- Footer -->
                <tr>
                  <td style="background-color: #f4f4f5; padding: 24px 40px; text-align: center;">
                    <p style="margin: 0; color: #71717a; font-size: 13px;">
                      You're receiving this because you have an active project on Example Co.
                    </p>
                    <p style="margin: 8px 0 0; color: #a1a1aa; font-size: 12px;">
                      © ${new Date().getFullYear()} Example Co. All rights reserved.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `

    const { data: emailData, error: emailError } = await resend.emails.send({
      from: 'Example Co <onboarding@resend.dev>',
      to: [founder.email],
      subject: `✅ Your project "${projectTitle}" is complete!`,
      html: emailHtml,
    })

    if (emailError) {
      console.error('Error sending email:', emailError)
      return new Response(JSON.stringify({ error: emailError.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    console.log('Email sent successfully:', emailData)

    return new Response(JSON.stringify({ 
      success: true, 
      message: 'Completion email sent',
      email_id: emailData?.id 
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred'
    console.error('Unexpected error:', errorMessage)
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
