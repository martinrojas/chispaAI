// Copy for the /about and /video pages. Kept beside topic.ts's short UI strings because it is long-form.
export const pages = {
  nav: { app: 'Open the app', about: 'About', video: 'Demo video' },
  videoId: 'SyIT6Rxf-oA',
  video: {
    eyebrow: 'Claude Community x Tavily Build Day · Atlanta',
    title: 'Our submission',
    lead: 'oh-shit.fyi was built in one afternoon at the Claude Community x Tavily Build Day in Atlanta, on Saturday, December 12, 2026.',
    videoTitle: 'oh-shit.fyi demo video',
    watchOnYouTube: 'Watch on YouTube',
    sections: [
      {
        heading: 'What we built',
        body: [
          'A phone-first web app for the first minutes after something goes wrong. You say or type what happened, and it answers with one action card: what to do right now, the next steps, who to call, and the sources it used.',
        ],
      },
      {
        heading: 'What it does today',
        list: [
          'Talk or type. Tap to talk, and the card is read back to you.',
          'Life-threatening words show a Call 911 card at once, before any AI runs.',
          'Location only when you tap for it. It gives you the words to tell the dispatcher and makes answers local. Nothing is saved.',
          'Every card lists its sources and the date they were found.',
          'A sample insurance plan adds the copay to injury answers.',
          'A Happening now row shows one live local item from official sites when there is one.',
        ],
      },
      {
        heading: 'How we used Tavily',
        list: [
          'Search limited to official sites (government, utility, weather) for phone numbers, hours and rules.',
          'News search with a time window for what is happening right now, like outages and closures.',
          'Extract to read the full page before a phone number or opening hours go on a card.',
        ],
      },
      {
        heading: 'How we used Claude',
        list: [
          'Claude Opus 5.5 through the Messages API runs the conversation. It chooses when to search and when to read a page, then fills in one typed card.',
          'The app checks each card against a schema before it reaches the screen.',
          'We built the app itself with Claude Code.',
        ],
      },
      {
        heading: 'What it runs on',
        list: [
          'One Cloudflare Worker serves the app and its API.',
          'React, Vite, Tailwind and shadcn/ui for the screen.',
          'ElevenLabs for speech in and out.',
          'OpenStreetMap to turn a location into an address.',
        ],
      },
    ],
  },
  about: {
    eyebrow: 'Atlanta · Outages · Injuries · Surprise bills',
    title: 'About oh-shit.fyi',
    lead: 'Your next step when things go wrong.',
    sections: [
      {
        heading: 'The problem',
        body: [
          'In the first minutes after a storm outage, an injury or a surprise medical bill, people freeze. Search gives ten links and a wall of text. A stressed person on a phone needs one next step, from a source they can trust.',
        ],
      },
      {
        heading: 'What the tool does',
        body: [
          'Tell it what happened, by voice or by typing. It answers with one action card at a time.',
        ],
        list: [
          'Do this now: one sentence.',
          'Two to five steps in order.',
          'Places and phone numbers, with a Call button.',
          'What is confirmed and what to check by phone.',
          'The sources, with the date they were found.',
        ],
      },
      {
        heading: 'How a question becomes a card',
        ordered: [
          'You talk or type.',
          'A safety check looks for life-threatening words. If it finds one, you get the Call 911 card and nothing else runs.',
          'Claude reads your message and your area, if you shared it.',
          'Tavily searches official sites and recent news, and reads the pages that matter.',
          'Claude writes one card from what was found. The app checks it and shows it.',
        ],
      },
      {
        heading: 'The demo in three questions',
        list: [
          'Power is out after the storm: who to report it to, how to stay safe, and the official outage number.',
          'Someone got hurt: urgent care or ER, nearby options, and the copay from the sample plan.',
          'A medical bill arrived: what to check and what to say.',
        ],
      },
      {
        heading: 'The peach',
        body: [
          'Our mark is a Georgia peach shaped like a speech bubble. The dot is the moment something goes wrong. The arrow is the next step. You say what happened, and it points you somewhere.',
        ],
      },
      {
        heading: 'What we chose on purpose',
        list: [
          'It never replaces 911. The Call 911 button is one tap away on every screen.',
          'It never invents a phone number, an address or opening hours.',
          'Location is asked only on a tap and is never saved. Only your ZIP, area and street name leave your phone, never your house number.',
          'It keeps no history. Start over clears everything.',
        ],
      },
      {
        heading: 'What it is not, yet',
        list: [
          'It is a one-day prototype for the Atlanta area, not medical or legal advice.',
          'The insurance plan is sample data. You cannot upload your own plan or bill yet.',
          'Coverage at a clinic shows as unknown until a real plan is connected.',
          'English only.',
        ],
      },
      {
        heading: 'What comes next',
        list: [
          'Upload your own plan and bill.',
          'Show which 911 center or non-emergency line covers your spot.',
          'Spanish.',
        ],
      },
    ],
  },
}

export type Section = { heading: string; body?: string[]; list?: string[]; ordered?: string[] }
