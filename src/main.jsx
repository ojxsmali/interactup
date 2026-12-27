import { createRoot } from 'react-dom/client'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import App from './App.jsx'
import { readDare } from './dare.js'
import './style.css'

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText)
document.documentElement.classList.remove('waiting')
// Pasting a challenge into a tab that is already here changes only the part after #, which loads nothing.
addEventListener('hashchange', () => readDare(location.hash) && location.reload())
createRoot(document.getElementById('root')).render(<App dare={readDare(location.hash)} />)
