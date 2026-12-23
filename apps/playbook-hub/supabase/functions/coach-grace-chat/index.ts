import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const N8N_WEBHOOK_URL = "https://your-n8n.example.com/webhook/YOUR_WEBHOOK_ID";

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message, sessionId } = await req.json();

    if (!message) {
      return new Response(
        JSON.stringify({ error: 'Message is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Sending message to Coach Grace:', { message, sessionId });

    // n8n chat webhooks typically expect 'chatInput' and 'sessionId' fields
    const response = await fetch(N8N_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chatInput: message,
        sessionId: sessionId || crypto.randomUUID(),
      }),
    });

    const responseText = await response.text();
    console.log('n8n raw response:', responseText);

    if (!response.ok) {
      console.error('n8n webhook error:', response.status, responseText);
      throw new Error(`Webhook responded with status ${response.status}`);
    }

    // Try to parse as JSON, fallback to text response
    let data;
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { output: responseText };
    }
    
    console.log('Coach Grace response:', data);

    return new Response(
      JSON.stringify(data),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error in coach-grace-chat:', errorMessage);
    return new Response(
      JSON.stringify({ error: 'Failed to get response from Coach Grace', details: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
