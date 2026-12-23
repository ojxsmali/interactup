import { createRoot } from 'react-dom/client'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import App from './App.jsx'
import './style.css'

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText)
createRoot(document.getElementById('root')).render(<App />)
