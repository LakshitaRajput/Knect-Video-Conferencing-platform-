import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import "../App.css"

export default function LandingPage() {
        const router = useNavigate();
  return (
    <div className='landingPageContainer'>
        <nav>
            <div className="navHeader"><h1>Knect</h1></div>
            <div className="navlist">
                <p onClick={() => {router("/guest")}}>Join As Guest</p>
                <p onClick={() => {router("/auth")}}>Register</p>
                <div onClick={() => {router("/auth")}} role='button'><p>Login</p></div>
            </div>
        </nav>
        <div className="landingMainContainer">
            <div>
                <h1><span style={{color: "yellow"}}>Talk</span> is where it all starts.</h1>
                <p>Start with a hello. Share a thought. Build something brilliant. It's all better when you're together.</p>
                <div role='button'>
                    <Link to={"/auth"}>Get Started</Link>
                </div>
            </div>
            <div>
                <img src="mobile.png" alt="Landing"></img>
            </div>
        </div>
    </div>
  )
}
