import React, { useEffect, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { searchUsers } from '../api/userApi';

const Search = () => {
    const location = useLocation();
    const query = new URLSearchParams(location.search).get('q');
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);

    useEffect(() => {
        const fetchUsers = async () => {
            if (!query) {
                setUsers([]);
                setSearched(false);
                return;
            }
            
            setLoading(true);
            try {
                const data = await searchUsers(query);
                setUsers(data.users);
            } catch (error) {
                console.error("Search error", error);
            } finally {
                setLoading(false);
                setSearched(true);
            }
        };

        fetchUsers();
    }, [query]);

    if (!query) {
        return (
            <div className="text-center text-gray-500 py-8">
                Inserisci una ricerca per iniziare.
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-bold mb-6">Risultati ricerca per "{query}"</h1>
            
            {loading ? (
                <div className="flex justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                </div>
            ) : searched && users.length === 0 ? (
                <p className="text-gray-500">Nessun utente trovato.</p>
            ) : (
                <div className="bg-white shadow rounded-lg overflow-hidden">
                    <ul className="divide-y divide-gray-200">
                        {users.map(user => (
                            <li key={user._id} className="p-4 hover:bg-gray-50 transition">
                                <Link to={`/profile/${user.username}`} className="flex items-center space-x-4">
                                    <div className="h-12 w-12 rounded-full bg-gray-200 overflow-hidden flex-shrink-0">
                                        {user.profileImage ? (
                                            <img src={user.profileImage} alt={user.username} className="h-full w-full object-cover" />
                                        ) : (
                                            <div className="h-full w-full flex items-center justify-center bg-gray-200 text-gray-500 font-bold uppercase">
                                                {user.username?.[0] || 'U'}
                                            </div>
                                        )}
                                    </div>
                                    <div>
                                        <p className="text-lg font-medium text-gray-900">{user.username}</p>
                                        {user.name && <p className="text-sm text-gray-500">{user.name}</p>}
                                        {user.profession && <p className="text-xs text-blue-600">{user.profession}</p>}
                                    </div>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};

export default Search;