# Allin1exam Question Bank Enhancer

The seven question-bank HTML files link to the CSS and JavaScript in this folder. Keep `question-bank-enhancer` beside the HTML files when serving the site so those relative links resolve.

For a new/random HTML file in the `onushiloni/` folder, the two standalone entry files can be linked instead:

```html
<link rel="stylesheet" href="question-bank.css" />
<script src="question-bank.js" defer></script>
```

The entry files load `question-bank-enhancer/question-bank.css` and `question-bank-enhancer/question-bank.js` relative to `onushiloni/`, so the HTML filename does not need to be one of the existing bank filenames.

No browser extension is required for the linked styles and interactions to load.

Select an option to see green/red feedback and track progress. In `c101.html`, use the teacher buttons to filter questions by teacher; click the active teacher again to restore the full bank. Use **সব উত্তর + ব্যাখ্যা** or **শুধু উত্তর** to reveal the answer key for the whole bank; click the active button again to restore the previous view. Save questions with their **Save** buttons; **Saved** filters the current bank to saved questions, and clicking it again restores all questions. Select **ব্যাখ্যা দেখুন** to reveal an individual explanation, and use the theme button to switch between dark and light mode.
