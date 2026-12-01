
import { appEvents } from "../events.js";

export type User = {
    id: number;
    username: string;
};

const users: User[] = [
    { id: 1, username: "Alina" }
];

export function getAllUsers() {
    return [...users];
}

export function addUser(user: User): boolean {
    const alreadyExists = users.some(
        existingUser => existingUser.id === user.id
    );

    if (alreadyExists) {
        return false;
    }

    const newUser: User = {
        ...user,
        username: user.username.trim()
    };

    users.push(newUser);

    appEvents.emit("user:created", newUser);

    return true;
}

export function updateUser(
    id: number,
    username: string
): User | undefined {
    const user = users.find(user => user.id === id);

    if (!user) {
        return undefined;
    }

    user.username = username.trim();

    return user;
}

export function deleteUser(id: number): User | undefined {
    const index = users.findIndex(user => user.id === id);

    if (index === -1) {
        return undefined;
    }

    return users.splice(index, 1)[0];
}
