package cn.cuc.edu.class11.service;

import cn.cuc.edu.class11.entity.User;
import cn.cuc.edu.class11.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;

    public User login(String userId, String password) {
        User user = userRepository.findByUserId(userId)
                .orElseThrow(() -> new RuntimeException("用户不存在"));

        if (!user.getPassword().equals(password)) {
            throw new RuntimeException("密码错误");
        }

        return user;
    }

    public User register(User user) {
        if (userRepository.findByUserId(user.getUserId()).isPresent()) {
            throw new RuntimeException("用户已存在");
        }
        user.setRelationStage("initial");
        return userRepository.save(user);
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    public void deleteUser(String userId) {
        User user = userRepository.findByUserId(userId)
                .orElseThrow(() -> new RuntimeException("用户不存在"));
        userRepository.delete(user);
    }

    public User updateUser(User user) {
        User existingUser = userRepository.findByUserId(user.getUserId())
                .orElseThrow(() -> new RuntimeException("用户不存在"));
        
        if (user.getNickname() != null) {
            existingUser.setNickname(user.getNickname());
        }
        if (user.getBio() != null) {
            existingUser.setBio(user.getBio());
        }
        if (user.getBirthday() != null) {
            existingUser.setBirthday(user.getBirthday());
        }
        if (user.getZodiac() != null) {
            existingUser.setZodiac(user.getZodiac());
        }
        if (user.getGender() != null) {
            existingUser.setGender(user.getGender());
        }
        if (user.getAge() != null) {
            existingUser.setAge(user.getAge());
        }
        if (user.getRelationStage() != null) {
            existingUser.setRelationStage(user.getRelationStage());
        }
        if (user.getAvatar() != null) {
            existingUser.setAvatar(user.getAvatar());
        }
        
        return userRepository.save(existingUser);
    }
}
