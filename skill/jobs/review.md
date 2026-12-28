Find what separates this person's stronger posts from their weaker ones on the target platform. Read inputs/posts.md and inputs/hooks.md. Don't search the web.

Each post in inputs/posts.md has a number, its views, and how that compares with their typical post. Some have only a note instead of the post's words. A note can be its first words or only its subject.

First, label every post:
- opening: the closest name in inputs/hooks.md, copied exactly, or "" if none fits or you can't see its first line
- format: story, list, how-to, opinion, question, result, announcement or joke, or "" if you can't tell

Then look for differences you can point to. Compare opening, format, subject and length. Leave out the time of day. Each finding needs at least three posts. Under posts, list every post that shares the trait, including the ones that went the other way. Listing only the posts that fit makes a weak finding look strong, and the script measures exactly the posts you list. A post that did unusually well is one post, not a pattern. Say what you saw, not why it happened. If nothing holds up, leave the lists empty. That is a good answer for a small number of posts.

Answer with one JSON object and nothing else:
{"posts":[{"n":1,"opening":"Number Reveal","format":"story"}],"more":[{"do":"what to do more of, in one plain sentence","saw":"what the posts have in common, in one plain sentence","posts":[1,4,9]}],"stop":[{"do":"what to do less of","saw":"what those posts have in common","posts":[2,3,7]}],"next":"one thing to try in the next post, changing only one thing"}

At most three under more and three under stop. Together, the posts under more should be above their typical post, and those under stop below it. Keep counts and multiples out of your sentences, because the script adds them. Write to the person as "you."
