import { Routes, Route } from 'react-router-dom';
import { Home } from './pages/Home';
import { Library } from './pages/Library';
import { Reader } from './pages/Reader';
import { OpenFiles } from './pages/OpenFiles';
import { UpdateToast } from './components/common/UpdateToast';

function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/library" element={<Library />} />
        <Route path="/read/:id" element={<Reader />} />
        <Route path="/open" element={<OpenFiles />} />
      </Routes>
      <UpdateToast />
    </>
  );
}

export default App;
