UPDATE public.mini_challenges SET active = false;

INSERT INTO public.mini_challenges (day_number, title, description, category, xp_reward, active, display_order) VALUES
(1, 'Takeaway + Question (after lunch)', $$Share one key takeaway from the morning session and one question you still have. React 👍 to a teammate's post if it helped you or you had the same question.

💡 One takeaway: What's one thing you learned from this morning's sessions?
❓ One question: What's something you're still curious about or would like more clarification on?$$, 'Welcome Center', 10, true, 1),
(1, '🦸 Day 1 Reflection: Which Superhero Would You Be?', $$Based on what you learned today, which superhero best represents the kind of Doer you want to be for your future founder, and why?

💡 Examples:
🦸 Superman – Reliable and always there when needed.
🦇 Batman – Prepared, resourceful, and always has a plan.
🕷️ Spider-Man – Adaptable, quick to learn, and ready to help.
🛡️ Captain America – Dependable, responsible, and a great team player.
⚡ The Flash – Fast, efficient, and gets things done.
🧠 Iron Man – Creative, innovative, and loves solving problems.
🖤 Black Panther – Strategic, calm under pressure, and leads with purpose.$$, 'Reflection System', 15, true, 2),
(1, 'Tomorrow, I will... (before EOS)', $$Complete the sentence with one specific action you'll take to prepare for Day 2.

🎯 Tomorrow, I will...

Examples:
• Review my Day 1 notes.
• Organize my workspace before training.
• Ask questions about topics I didn't fully understand.
• Make sure my internet and equipment are ready.

Let's end the day by setting ourselves up for success! 🚀$$, 'Welcome Center', 10, true, 3),
(1, '👋 Every Dreamer has a story', $$Build personal connections by sharing the story behind why you joined.

Share:
• Where are you from?
• Why did you join Example Co?
• What is one dream you're working toward?

Optional: share a selfie, workspace, pet, coffee, or favourite view.

Behind every screen is a unique story, dream, and goal. We can't wait to get to know you!$$, 'Community Events', 20, true, 4),
(2, '🦸 Day 2 Reflection: Your Future Doer Superpower', $$If you could instantly master one of today's skills, which would you choose, and how would it help your future founder?

💡 Examples: Graphic Design · Social Media · Funnels · Websites · SOP Creation$$, 'Reflection System', 15, true, 5),
(3, '🎮 Day 3 Reflection: Choose Your Character Class', $$If today's skills made you a character in a game, which role would you choose, and why?

🛡️ The Organizer – Masters project management.
💬 The Support Hero – Delivers amazing customer experiences.
📈 The Data Detective – Uses metrics to solve problems.
📥 The Inbox Ninja – Keeps everything organized and under control.$$, 'Reflection System', 15, true, 6),
(4, '🎨 Day 4 Reflection: If You Were a Canva Template...', $$Based on what you learned today, what type of Canva design would best represent you, and why?

💡 Examples:
• A bold social media post
• A clean business presentation
• An inspiring quote graphic
• A colorful event flyer
• A minimalist brand kit$$, 'Reflection System', 15, true, 7),
(5, '📱 Day 5 Reflection: If You Went Viral as a Doer…', $$Imagine one of your posts reached 10 million views overnight. 🤯 What type of content would you want to go viral for?

💡 Trending ideas:
🎥 "A Day in My Life as a Doer" vlog
💻 Work-from-home setup or desk transformation
✨ Before & After Canva or design transformations
🎬 POV: A day working with a founder
☕ Productivity or study-with-me content
💼 Career glow-up or skills journey
🎙️ Storytime: My biggest lesson as a Doer
😂 Relatable Doer memes every remote worker understands

🌈 Keep it positive, professional, and wholesome. Reply in the thread, then react to or reply to at least one classmate's post.$$, 'Reflection System', 15, true, 8),
(6, '📱 Day 6 Reflection: Which Social Media Platform Are You?', $$If you were a social media platform, which one would you be, and why?

🎵 TikTok – Creative, quick to adapt, full of fresh ideas.
📸 Instagram – Visual, detail-oriented, loves storytelling.
💼 LinkedIn – Professional, reliable, focused on growth.
▶️ YouTube – Patient, informative, enjoys teaching others.
📌 Pinterest – Organized, creative, full of inspiration.
💬 Facebook – Community-focused and great at building connections.$$, 'Reflection System', 15, true, 9),
(7, '🎮 Day 7 Reflection: Level Up Your Founder!', $$If your future founder's business were a video game, which part would you level up first using what you learned today, and why?

⚡ Website · 📱 Social Media · ✍️ Sales Copy · 📊 Analytics · 🤖 Automation$$, 'Reflection System', 15, true, 10),
(9, '🎬 Day 9 Reflection: If Your Email Marketing Journey Was a Movie...', $$Which real movie title best represents your email marketing journey, and why?

🎥 Examples:
The Pursuit of Happyness – Building trust takes time, but it's worth it.
Finding Nemo – Every lead is worth nurturing until they find their way back.
Inside Out – Great emails connect through emotion.
The Greatest Showman – Tell a compelling story people remember.
Back to the Future – Learning today to build better customer relationships tomorrow.$$, 'Community Events', 15, true, 11),
(10, '🏆 Day 10 Reflection: Founder MVP', $$Think about everything you learned this week (Days 6–10). If your future founder could thank you for just ONE thing, what would you want it to be, and why?

💡 Examples:
📧 "Thanks for creating email campaigns that convert!"
🎥 "Thanks for making our content stand out!"
🌐 "Thanks for improving our website!"
🔍 "Thanks for helping more people find our business!"
📱 "Thanks for keeping our marketing organized!"$$, 'Community Events', 15, true, 12),
(13, '💙 Week 3 Reflection: Worth the Match', $$Imagine you've just had your very first Founder Meeting. Your founder is so impressed they post about you using just ONE hashtag. What hashtag do you hope they'd use?

💡 Examples: #Reliable · #Proactive · #ProblemSolver · #FastLearner · #EasyToWorkWith · #Trustworthy · #Organized · #GreatCommunicator · #FounderReady · #CanDoDoer$$, 'Community Events', 15, true, 13),
(20, '🦋 Final Reflection: The Doer Evolution', $$You've made it to the end of your training journey! 🎉

If your training journey were an evolution, what did you evolve from, and what have you evolved into?

💡 Examples:
🌱 Curious Learner → Confident Doer
😅 Unsure Beginner → Problem Solver
📚 Student → Founder Support Partner
🌟 Dreamer → Action Taker
💡 Learning the Basics → Ready to Make an Impact$$, 'Community Events', 20, true, 14),
(NULL, '🎉 Wins (every Wednesday & Thursday)', $$What's one win you're proud of today?

Examples:
• Finished my project
• Asked a question
• Helped a teammate
• Improved my quiz score
• Stayed focused today

Big or small — it counts! Progress isn't measured only by big milestones. Sometimes showing up is already a win.$$, 'Community Events', 10, true, 15),
(NULL, '💡 Tuesday Tips (from Week 2)', $$Share one tip that helped you this week.

Ideas: productivity hack · AI prompt · keyboard shortcut · study method · time management tip

Everyone learns something different — your small tip could make someone else's day easier.$$, 'Community Events', 10, true, 16),
(NULL, '🙌 Friday Shout-outs', $$Give a shout-out to someone who helped or encouraged you this week using the shout-out form: https://forms.gle/YOUR_FORM

Tell us:
• Who?
• What did they do?
• Why did it matter?

Success is never a solo journey — let's recognize the people who made our week better.$$, 'Community Events', 10, true, 17),
(NULL, '🎓 Graduation Day: Dreamer to Doer', $$Complete the sentence:

"When I started, I was a Dreamer. Today, I am a Doer because..."

Optional: share advice for the next cohort.

Twenty days ago this journey began with hope. Today it ends with growth. Your story may inspire the next Dreamer.$$, 'Community Events', 25, true, 18);