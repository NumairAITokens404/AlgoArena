import "./LanguageSelector.css";

function LanguageSelector({ language, setLanguage, languages = ["JavaScript", "Python", "C++"], disabled = false }) {

    return (
        <div className="language-selector">

            <label htmlFor="language">
                LANGUAGE
            </label>

            <select
                id="language"
                disabled={disabled}
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
            >
                {languages.map((item) => (
                    <option
                        key={item}
                        value={item}
                    >
                        {item}
                    </option>
                ))}
            </select>

        </div>
    );
}

export default LanguageSelector;