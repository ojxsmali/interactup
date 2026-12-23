import Loud from '../Loud.jsx'

const FAQ = [
  [
    'Does it cost anything?',
    'The community, the fluency batches, the debates and the international meets are free. The LinkedIn branding programme is paid.',
  ],
  [
    'I freeze on stage. Is this for me?',
    'Yes, it is built for you. You start in a small, friendly group and move up through short rounds: one-minute talks, debates, mock press, storytelling and theatre.',
  ],
  [
    'Do I have to be a student, or in India?',
    'No. Working professionals are welcome, and InteractUp International meets online every month, so you can join from anywhere.',
  ],
  [
    'What do I get for winning?',
    'A certificate with its own ID that anyone can verify, which you can add to your CV and LinkedIn. If you lose a round, your level is saved and you carry on from there.',
  ],
]

export default function Questions() {
  return (
    <section className="field paper" id="questions">
      <Loud>Before you ask.</Loud>
      <div className="faq">
        {FAQ.map(([question, answer]) => (
          <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
