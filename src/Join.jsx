import { COMMUNITY } from './content.js'

// Some groups have their own form. The rest are joined through the WhatsApp community.
export default function Join({ circle, className }) {
  return (
    <a className={className} href={circle.link ?? COMMUNITY} target="_blank" rel="noopener">
      {circle.link ? `Apply for ${circle.name}` : 'Ask in the WhatsApp community'}
    </a>
  )
}
