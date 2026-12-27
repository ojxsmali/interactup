import { FAQ } from '../content.js'
import Loud from '../Loud.jsx'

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
