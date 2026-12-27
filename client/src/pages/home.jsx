import { Link } from "react-router-dom";
import RainyKeyboard from "../components/keyboard/Keyboard";

function home() {
  return (
    <div className="home-container">
      <div className="home-text-center">
        <h1 className="home-title">
          Dev Type
        </h1>
        <p className="home-subtitle">
          Boost your Typing with a FUN game!
        </p>
        <Link 
          to="/practice" 
          className="start-button"
        >
          START PLAYING &rarr;
        </Link>
        <div className="home-keyboard-wrapper">
          <RainyKeyboard />
        </div>
      </div>
    </div>
  );
}
export default home;